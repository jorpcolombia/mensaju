package com.mensaju.app.ui

import android.Manifest
import android.net.Uri
import androidx.activity.compose.LocalActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.mensaju.app.AppContainer
import com.mensaju.app.MainActivity
import com.mensaju.app.auth.LoginScreen
import com.mensaju.app.data.AppUpdate
import com.mensaju.app.data.Session
import com.mensaju.app.inbox.InboxScreen
import com.mensaju.app.inbox.InboxViewModel
import com.mensaju.app.media.MediaViewerScreen
import com.mensaju.app.settings.ChangePhoneDialog
import com.mensaju.app.settings.SettingsScreen
import com.mensaju.app.start.DirectoryScreen
import com.mensaju.app.start.NewConversationScreen
import com.mensaju.app.thread.ThreadScreen
import com.mensaju.app.thread.ThreadViewModel
import kotlinx.coroutines.flow.StateFlow

/** Signed out: the login. Signed in: the inbox and what opens from it. */
@Composable
fun MensajuRoot(container: AppContainer, openConversation: StateFlow<String?>) {
    val session by container.sessions.session.collectAsStateWithLifecycle()
    val clerkReady by container.staffAuth.isInitializedOrTrue().collectAsState(initial = !container.staffAuth.configured)

    // A team session whose Clerk sign-in is gone (revoked, signed out on the web) goes back to the login.
    LaunchedEffect(session, clerkReady) {
        if (session == Session.Staff && clerkReady && !container.staffAuth.signedIn) container.signOut()
    }

    // A build the server no longer serves: only the way to update, signed in or not.
    val update by container.update.collectAsStateWithLifecycle()
    (update as? AppUpdate.Required)?.let {
        UpdateRequiredScreen(it.url)
        return
    }

    when {
        session == Session.Staff && !clerkReady -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
        session == Session.SignedOut -> LoginScreen(staffAvailable = container.staffAuth.configured)
        // A new session starts from the inbox, with its own screens' state.
        else -> androidx.compose.runtime.key(session) { SignedIn(container, session, openConversation) }
    }
}

private fun com.mensaju.app.auth.StaffAuth.isInitializedOrTrue() =
    if (configured) isInitialized else kotlinx.coroutines.flow.MutableStateFlow(true)

@Composable
private fun SignedIn(container: AppContainer, session: Session, openConversation: StateFlow<String?>) {
    val nav = rememberNavController()
    val activity = LocalActivity.current as? MainActivity
    val inbox: InboxViewModel = viewModel(key = "inbox-$session")
    var confirmingPhone by remember { mutableStateOf(false) }

    // Android 13+ asks before an app may notify.
    val askNotifications = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {}
    LaunchedEffect(Unit) {
        if (MainActivity.NEEDS_NOTIFICATION_PERMISSION && !container.notifier.canNotify()) {
            askNotifications.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    // A tapped notification opens its conversation.
    val toOpen by openConversation.collectAsStateWithLifecycle()
    LaunchedEffect(toOpen) {
        toOpen?.let { id ->
            nav.navigate("thread/$id") { launchSingleTop = true }
            activity?.consumeOpenConversation()
        }
    }

    // Photos or videos shared from another app: choose the conversation in the inbox, then they wait there.
    LaunchedEffect(Unit) {
        container.sharedMedia.collect { uris -> if (uris.isNotEmpty()) nav.popBackStack("inbox", inclusive = false) }
    }

    NavHost(nav, startDestination = "inbox") {
        composable("inbox") {
            InboxScreen(
                vm = inbox,
                onOpen = { nav.navigate("thread/${it.conversation.id}?own=${it.own}") },
                // The team writes from its accounts; someone without one writes to an account as themselves.
                onNew = { nav.navigate(if (inbox.staff && inbox.sendableAccounts.isNotEmpty()) "new" else "directory") },
                onSettings = { nav.navigate("settings") },
                onConfirmPhone = { confirmingPhone = true },
                banner = { NewVersionBanner(container) },
            )
            if (confirmingPhone) {
                ChangePhoneDialog(
                    container,
                    onDone = { confirmingPhone = false },
                    onDismiss = { confirmingPhone = false },
                )
            }
        }
        composable(
            "thread/{id}?own={own}",
            arguments = listOf(
                navArgument("id") { type = NavType.StringType },
                // From the inbox, which side; from a notification, unset (the ids the app saw as theirs).
                navArgument("own") { type = NavType.StringType; nullable = true; defaultValue = null },
            ),
        ) {
            val vm: ThreadViewModel = viewModel()
            ThreadScreen(
                vm = vm,
                onBack = { nav.popBackStack() },
                onOpenMedia = { type, url -> nav.navigate("viewer?type=$type&url=${Uri.encode(url)}") },
            )
        }
        composable(
            "viewer?type={type}&url={url}",
            arguments = listOf(navArgument("type") { type = NavType.StringType }, navArgument("url") { type = NavType.StringType }),
        ) { entry ->
            MediaViewerScreen(
                type = entry.arguments?.getString("type") ?: "image",
                url = entry.arguments?.getString("url").orEmpty(),
                onClose = { nav.popBackStack() },
            )
        }
        composable("directory") {
            DirectoryScreen(container, onBack = { nav.popBackStack() }, onOpen = { id ->
                nav.navigate("thread/$id?own=true") { popUpTo("inbox") }
            })
        }
        composable("new") {
            NewConversationScreen(
                container,
                accounts = inbox.sendableAccounts,
                preselected = inbox.accountId,
                onBack = { nav.popBackStack() },
                onOpen = { id -> nav.navigate("thread/$id") { popUpTo("inbox") } },
            )
        }
        composable("settings") { SettingsScreen(container, onBack = { nav.popBackStack() }) }
    }
}

/** Shown on the inbox while a newer build is recommended, until closed. */
@Composable
private fun NewVersionBanner(container: AppContainer) {
    val update by container.update.collectAsStateWithLifecycle()
    val dismissed by container.updateBannerDismissed.collectAsStateWithLifecycle()
    val recommended = update as? AppUpdate.Recommended ?: return
    if (!dismissed) UpdateBanner(recommended.url, onDismiss = { container.updateBannerDismissed.value = true })
}
