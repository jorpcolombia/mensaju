package com.mensaju.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// The web's tokens (apps/web/app/globals.css).
val Tinta = Color(0xFF12282A)
val Petroleo = Color(0xFF0F3D3E)
val PetroleoClaro = Color(0xFF1D5A5A)
val Mango = Color(0xFFFFB627)
val MangoSuave = Color(0xFFFFE6A8)
val Niebla = Color(0xFFEDF3F1)
val Linea = Color(0xFFD0DCD8)
val Gris = Color(0xFF4D6467)
val Rojo = Color(0xFFAD2419)
val Verde = Color(0xFF17694A)
val VerdeSuave = Color(0xFFD6EFE2)

private val Light = lightColorScheme(
    primary = Petroleo,
    onPrimary = Color.White,
    primaryContainer = VerdeSuave,
    onPrimaryContainer = Tinta,
    secondary = Mango,
    onSecondary = Tinta,
    secondaryContainer = MangoSuave,
    onSecondaryContainer = Tinta,
    background = Color.White,
    onBackground = Tinta,
    surface = Color.White,
    onSurface = Tinta,
    surfaceVariant = Niebla,
    onSurfaceVariant = Gris,
    // Material's defaults for these are lilac; ours are the web's greys.
    surfaceTint = Petroleo,
    surfaceContainerLowest = Color.White,
    surfaceContainerLow = Color(0xFFF7FAF9),
    surfaceContainer = Color(0xFFF2F6F5),
    surfaceContainerHigh = Color(0xFFEFF4F3),
    surfaceContainerHighest = Niebla,
    outline = Linea,
    outlineVariant = Linea,
    error = Rojo,
)

private val Dark = darkColorScheme(
    primary = Mango,
    onPrimary = Tinta,
    primaryContainer = PetroleoClaro,
    onPrimaryContainer = Color.White,
    secondary = Mango,
    onSecondary = Tinta,
    background = Color(0xFF0B1F20),
    onBackground = Color(0xFFE6EEEC),
    surface = Color(0xFF0B1F20),
    onSurface = Color(0xFFE6EEEC),
    surfaceVariant = Color(0xFF173335),
    onSurfaceVariant = Color(0xFFA9BDBA),
    surfaceTint = Mango,
    surfaceContainerLowest = Color(0xFF071718),
    surfaceContainerLow = Color(0xFF0F2526),
    surfaceContainer = Color(0xFF122a2b),
    surfaceContainerHigh = Color(0xFF152f30),
    surfaceContainerHighest = Color(0xFF173335),
    outline = Color(0xFF2F4C4E),
    outlineVariant = Color(0xFF2F4C4E),
    error = Color(0xFFFFB4A9),
)

@Composable
fun MensajuTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = if (isSystemInDarkTheme()) Dark else Light, content = content)
}
