package com.mensaju.app.ui

import android.content.Context
import android.text.format.DateFormat
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.mensaju.app.R
import com.mensaju.app.auth.StaffAuthException
import com.mensaju.app.data.ApiException
import com.mensaju.app.data.Conversation
import com.mensaju.app.ui.theme.Mango
import com.mensaju.app.ui.theme.Petroleo
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle

/**
 * What a conversation is called: the account for a customer; for the team, the name it gave the
 * customer, else the name in the customer's profile, else the phone the team wrote to, else "Cliente"
 * and the last 4 of the id.
 */
fun conversationTitle(context: Context, conversation: Conversation, staff: Boolean): String =
    if (!staff) {
        conversation.accountName ?: context.getString(R.string.app_name)
    } else {
        conversation.customerName ?: conversation.customerProfileName ?: conversation.customerPhone
            ?: context.getString(R.string.customer_code, conversation.customerId.takeLast(4).uppercase())
    }

/** The language of the phone among those the app is written in (es, en, pt); Spanish otherwise. */
fun appLanguage(): String = java.util.Locale.getDefault().language.takeIf { it in setOf("es", "en", "pt") } ?: "es"

fun parseInstant(iso: String?): Instant? = iso?.let { runCatching { Instant.parse(it) }.getOrNull() }

/** The time for today, "Ayer", or the date, like the web's inbox. */
fun formatListTime(context: Context, iso: String?): String {
    val instant = parseInstant(iso) ?: return ""
    val zone = ZoneId.systemDefault()
    val date = instant.atZone(zone).toLocalDate()
    val today = LocalDate.now(zone)
    return when (date) {
        today -> formatTime(context, iso)
        today.minusDays(1) -> context.getString(R.string.yesterday)
        else -> DateTimeFormatter.ofLocalizedDate(FormatStyle.SHORT).format(date)
    }
}

fun formatTime(context: Context, iso: String?): String {
    val instant = parseInstant(iso) ?: return ""
    val pattern = if (DateFormat.is24HourFormat(context)) "HH:mm" else "h:mm a"
    return DateTimeFormatter.ofPattern(pattern).withZone(ZoneId.systemDefault()).format(instant)
}

/** "Hoy", "Ayer" or the full date, for separators inside a thread. */
fun formatDay(context: Context, date: LocalDate): String {
    val today = LocalDate.now()
    return when (date) {
        today -> context.getString(R.string.today)
        today.minusDays(1) -> context.getString(R.string.yesterday)
        else -> DateTimeFormatter.ofLocalizedDate(FormatStyle.LONG).format(date)
    }
}

/** An API error code as text for people, like apps/web/lib/errors.ts. Unknown codes get a general sentence. */
fun errorText(context: Context, error: Throwable): String {
    val code = (error as? ApiException)?.code ?: (error as? StaffAuthException)?.code
    val res = when (code) {
        null -> if (error is java.io.IOException) R.string.error_network else R.string.error_generic
        "invalid_code", "form_code_incorrect" -> R.string.error_invalid_code
        "login_expired", "verification_expired" -> R.string.error_code_expired
        "login_taken" -> R.string.error_qr_taken
        "phone_in_use" -> R.string.error_phone_in_use
        "too_many_attempts", "too_many_requests", "http_429" -> R.string.error_too_many
        "captcha_required", "captcha_failed", "captcha_unavailable" -> R.string.error_captcha
        "missing_country_code" -> R.string.error_missing_country_code
        "unsupported_country_code" -> R.string.error_unsupported_country
        "rate_limit_exceeded" -> R.string.error_rate_limit
        "daily_messages_exceeded" -> R.string.error_daily_limit
        "monthly_contacts_exceeded" -> R.string.error_monthly_limit
        "account_blocked_by_you" -> R.string.error_blocked_by_you
        "blocked_by_customer" -> R.string.error_blocked_by_customer
        "request_pending" -> R.string.error_request_pending
        "customer_requests_exceeded" -> R.string.error_customer_requests
        "account_blocked" -> R.string.error_account_blocked
        "attachment_too_large" -> R.string.error_too_large
        "attachment_type_mismatch" -> R.string.error_file_type
        "attachment_not_uploaded", "upload_failed" -> R.string.error_upload
        "reply_not_found" -> R.string.error_reply_not_found
        "too_late" -> R.string.error_too_late
        "too_many_pinned" -> R.string.error_too_many_pinned
        "already_viewed" -> R.string.error_already_viewed
        "not_for_you" -> R.string.error_not_for_you
        "only_one_option" -> R.string.error_only_one_option
        "sticker_not_available" -> R.string.error_sticker_not_available
        "option_not_found" -> R.string.error_option_not_found
        "payload_too_large" -> R.string.error_payload_too_large
        "invalid_json" -> R.string.error_invalid_json
        "form_identifier_exists" -> R.string.error_form_identifier_exists
        "signup_rate_limit_exceeded" -> R.string.error_signup_rate_limit
        "reverification_cancelled" -> R.string.error_reverification_cancelled
        "too_many_searches" -> R.string.error_too_many_searches
        "app_outdated" -> R.string.update_required_title
        "forbidden", "http_403" -> R.string.error_forbidden
        "not_found", "http_404" -> R.string.error_not_found
        else -> null
    }
    return when {
        res != null -> context.getString(res)
        // Clerk explains its own errors (in English); better that than a bare code.
        error is StaffAuthException -> error.message ?: context.getString(R.string.error_generic)
        else -> context.getString(R.string.error_with_code, code)
    }
}

@Composable
fun Avatar(name: String, url: String?, size: Dp = 48.dp, background: Color = Petroleo) {
    Box(
        Modifier.size(size).clip(CircleShape).background(background),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            initials(name),
            color = Mango,
            fontWeight = FontWeight.Bold,
            fontSize = (size.value * 0.36f).sp,
        )
        if (url != null) {
            AsyncImage(
                model = url,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier.size(size).clip(CircleShape),
            )
        }
    }
}

private fun initials(name: String): String =
    name.split(' ', '-').filter { it.isNotBlank() }.take(2).joinToString("") { it.first().uppercase() }.ifEmpty { "?" }

@Composable
fun SectionLabel(text: String, modifier: Modifier = Modifier) {
    Text(text, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = modifier)
}
