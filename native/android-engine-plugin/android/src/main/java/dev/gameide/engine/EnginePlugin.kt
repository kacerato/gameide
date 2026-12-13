package dev.gameide.engine

import android.app.Activity
import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Process
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.io.File

@InvokeArg
class LaunchArgs {
    /** "love" | "solar2d" */
    lateinit var engine: String
    /** absolute folder with the synced project (inside app files dir) */
    lateinit var dir: String
    /** debug socket port opened by the Rust side */
    var port: Int = 0
    var env: Map<String, String> = emptyMap()
}

/**
 * Starts the embedded engine in a separate process (":game"), because SDL
 * cannot be restarted inside the same process. The engine talks back to the
 * IDE through the same TCP debug socket used on desktop.
 */
@TauriPlugin
class EnginePlugin(private val activity: Activity) : Plugin(activity) {

    private fun activityFor(engine: String): String = when (engine) {
        "love" -> "org.love2d.android.GameActivity"
        "solar2d" -> "com.ansca.corona.CoronaActivity"
        else -> throw IllegalArgumentException("motor desconhecido: $engine")
    }

    @Command
    fun launch(invoke: Invoke) {
        val args = invoke.parseArgs(LaunchArgs::class.java)
        val dir = File(args.dir)
        if (!dir.isDirectory) { invoke.reject("pasta do projeto não existe: ${args.dir}"); return }
        val intent = Intent().apply {
            setClassName(activity.packageName, activityFor(args.engine))
            data = Uri.fromFile(dir)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_MULTIPLE_TASK)
            putExtra("GAMEIDE_DEBUG_PORT", args.port)
            putExtra("GAMEIDE_PROJECT_ROOT", dir.absolutePath)
            for ((k, v) in args.env) putExtra(k, v)
            // TODO(agent): LÖVE Android has no os.getenv for these; GameActivity must
            // forward the extras as `arg` entries or a small "gameide_env.lua" file
            // written next to main.lua (preferred: no engine patch needed).
        }
        activity.startActivity(intent)
        invoke.resolve(JSObject().put("started", true))
    }

    @Command
    fun stop(invoke: Invoke) {
        val am = activity.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        for (p in am.runningAppProcesses ?: emptyList()) {
            if (p.processName.endsWith(":game")) Process.killProcess(p.pid)
        }
        invoke.resolve()
    }
}
