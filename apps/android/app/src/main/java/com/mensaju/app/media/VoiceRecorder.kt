package com.mensaju.app.media

import android.content.Context
import android.media.MediaRecorder
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import java.io.File
import java.util.UUID

/** What makes a voice note out of an audio file: how long it lasts and its loudness over time (0 to 100). */
data class VoiceInfo(val durationMs: Long, val waveform: List<Int>)

/** A finished recording: the file to send and what to send with it. */
data class Recording(val uri: Uri, val voice: VoiceInfo)

/**
 * Records a voice note as the web's `VoiceRecorder.tsx` does: AAC in an MP4 file (`audio/mp4`, which
 * every phone and browser plays), sampling its loudness every 80 ms for the waveform.
 */
class VoiceRecorder(private val context: Context) {
    private var recorder: MediaRecorder? = null
    private var file: File? = null
    private var startedAt = 0L
    private val samples = mutableListOf<Float>()

    val elapsedMs: Long get() = if (recorder == null) 0 else SystemClock.elapsedRealtime() - startedAt

    /** Starts recording; throws if the microphone can't be used. */
    fun start() {
        val dir = File(context.cacheDir, "voice").apply { mkdirs() }
        val output = File(dir, "${UUID.randomUUID()}.m4a")
        @Suppress("DEPRECATION")
        val r = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) MediaRecorder(context) else MediaRecorder()
        try {
            r.setAudioSource(MediaRecorder.AudioSource.VOICE_COMMUNICATION)
            r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            r.setAudioChannels(1)
            r.setAudioSamplingRate(44_100)
            r.setAudioEncodingBitRate(48_000)
            r.setOutputFile(output.absolutePath)
            r.prepare()
            r.start()
        } catch (e: Exception) {
            r.release()
            output.delete()
            throw e
        }
        recorder = r
        file = output
        samples.clear()
        startedAt = SystemClock.elapsedRealtime()
    }

    /** The loudness right now, 0 to 1. Called every [SAMPLE_MS] while recording, it also feeds the waveform. */
    fun sample(): Float {
        val amplitude = runCatching { recorder?.maxAmplitude ?: 0 }.getOrDefault(0)
        val level = amplitude / 32_767f
        samples.add(level)
        return level
    }

    /** Stops and gives the recording, or null when it was too short to keep. */
    fun finish(): Recording? {
        val r = recorder ?: return null
        val output = file
        val durationMs = elapsedMs
        recorder = null
        file = null
        val stopped = runCatching { r.stop() }.isSuccess
        r.release()
        if (output == null) return null
        if (!stopped || durationMs < MIN_MS || output.length() == 0L) {
            output.delete()
            return null
        }
        return Recording(Uri.fromFile(output), VoiceInfo(durationMs, summarize(samples)))
    }

    fun cancel() {
        val r = recorder ?: return
        recorder = null
        runCatching { r.stop() }
        r.release()
        file?.delete()
        file = null
    }

    companion object {
        const val MIME_TYPE = "audio/mp4"
        const val SAMPLE_MS = 80L
        private const val MIN_MS = 500L
        private const val MAX_LEVELS = 64

        /** The loudness of the whole recording in at most 64 steps, relative to its loudest moment (`summarize`). */
        fun summarize(samples: List<Float>): List<Int> {
            if (samples.isEmpty()) return listOf(0)
            val size = maxOf(1f, samples.size / MAX_LEVELS.toFloat())
            val levels = (0 until minOf(MAX_LEVELS, samples.size)).map { i ->
                val from = (i * size).toInt()
                val to = maxOf(((i + 1) * size).toInt(), from + 1).coerceAtMost(samples.size)
                samples.subList(from, to).max()
            }
            val loudest = maxOf(0.02f, levels.max())
            return levels.map { Math.round(it / loudest * 100) }
        }
    }
}
