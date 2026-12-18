# R8 for release builds (app/build.gradle.kts). Most libraries bring their own rules (OkHttp, Okio, Coil,
# Media3, Firebase, Play services, kotlinx.serialization's for @Serializable classes); these cover the rest.

# Where a crash happened, readable with the mapping file R8 writes (build/outputs/mapping/release).
-keepattributes SourceFile,LineNumberTable,*Annotation*,Signature,InnerClasses,EnclosingMethod,Exceptions
-renamesourcefileattribute SourceFile

# kotlinx.serialization: the DTOs of data/ and the events decoded in the screens, found by their companion's
# serializer(). The library's own rules cover most of it; these keep the named companions and serializers too.
-keepclassmembers @kotlinx.serialization.Serializable class com.mensaju.app.** {
    *** Companion;
    kotlinx.serialization.KSerializer serializer(...);
}
-keepclasseswithmembers class com.mensaju.app.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class com.mensaju.app.**$$serializer { *; }
-keepclassmembers class com.mensaju.app.** {
    *** Companion;
}
-dontnote kotlinx.serialization.**

# Ably (io.ably.pubsub:device-android): reflection on its own types (Gson, msgpack) and its HTTP/WebSocket stack.
-keep class io.ably.** { *; }
-keep interface io.ably.** { *; }
-dontwarn io.ably.**
-keep class org.msgpack.** { *; }
-dontwarn org.msgpack.**
-keep class com.google.gson.** { *; }
-keepclassmembers,allowobfuscation class * {
    @com.google.gson.annotations.SerializedName <fields>;
}
-dontwarn org.java_websocket.**
-keep class org.java_websocket.** { *; }

# Clerk (com.clerk:clerk-android-api): its models are read by reflection (serialization, Retrofit).
-keep class com.clerk.** { *; }
-keep interface com.clerk.** { *; }
-dontwarn com.clerk.**
-keepattributes RuntimeVisibleAnnotations,RuntimeVisibleParameterAnnotations,AnnotationDefault
-keep,allowobfuscation,allowshrinking interface retrofit2.Call
-keep,allowobfuscation,allowshrinking class retrofit2.Response
-keep,allowobfuscation,allowshrinking class kotlin.coroutines.Continuation
-dontwarn retrofit2.**

# OkHttp and Okio (their own rules cover them; quiet the optional platforms).
-dontwarn okhttp3.internal.platform.**
-dontwarn org.bouncycastle.**
-dontwarn org.conscrypt.**
-dontwarn org.openjsse.**

# Media3 (ExoPlayer) and Firebase Messaging bring their own rules (renderers and extractors loaded by name,
# component registrars); the push service is in the manifest, which keeps it.
-dontwarn androidx.media3.**
-dontwarn com.google.firebase.**

# The Turnstile page calls these from JavaScript (auth/Turnstile.kt).
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Release builds don't log what only helps while developing: Log.d, Log.i and Log.v calls are removed.
# Log.w and Log.e stay (they never carry tokens).
-assumenosideeffects class android.util.Log {
    public static boolean isLoggable(java.lang.String, int);
    public static int v(...);
    public static int d(...);
    public static int i(...);
}
