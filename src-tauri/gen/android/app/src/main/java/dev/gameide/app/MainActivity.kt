package dev.gameide.app

import android.annotation.SuppressLint
import android.content.Intent
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.view.View
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.content.FileProvider
import java.io.File
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

/**
 * Full screen, portrait IDE.
 *  - status/navigation bars hidden (immersive; swipe from the edge shows them for a moment)
 *  - the on-screen keyboard shrinks the WebView instead of covering the editor: with
 *    edge-to-edge (forced on Android 15) adjustResize alone no longer resizes the
 *    content, so the IME/bars/cutout insets are applied as padding of the content view.
 *  - Back is handled in the page through Tauri's `back-button` event (src/tools/native/
 *    android-back.ts); `GameIDEAndroid.moveToBack()` sends the IDE to the background
 *    instead of destroying it.
 */
class MainActivity : TauriActivity() {
  /** JS bridge used by src/tools/native/android-back.ts (official `back-button` event + this). */
  private inner class AndroidBridge {
    /** send the IDE to the background instead of destroying it (keeps open files and the game) */
    @JavascriptInterface fun moveToBack() { runOnUiThread { moveTaskToBack(true) } }

    /** app cache folder: files to share are written here (FileProvider `cache-path`) */
    @JavascriptInterface fun cacheDir(): String = this@MainActivity.cacheDir.absolutePath

    /** opens the Android share sheet for a file inside the cache folder (WebView ignores blob downloads) */
    @JavascriptInterface fun shareFile(path: String, mime: String): Boolean {
      val file = File(path).canonicalFile
      if (!file.path.startsWith(this@MainActivity.cacheDir.canonicalPath + File.separator) || !file.isFile) return false
      runOnUiThread {
        val uri = FileProvider.getUriForFile(this@MainActivity, "$packageName.fileprovider", file)
        val send = Intent(Intent.ACTION_SEND).apply {
          type = mime.ifEmpty { "application/octet-stream" }
          putExtra(Intent.EXTRA_STREAM, uri)
          addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        startActivity(Intent.createChooser(send, file.name))
      }
      return true
    }
  }

  @SuppressLint("JavascriptInterface")
  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    webView.addJavascriptInterface(AndroidBridge(), "GameIDEAndroid")
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    val content = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(content) { v, insets ->
      val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
      val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
      v.setPadding(bars.left, bars.top, bars.right, maxOf(bars.bottom, ime.bottom))
      WindowInsetsCompat.CONSUMED
    }
    hideSystemBars()
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) hideSystemBars()
  }

  private fun hideSystemBars() {
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    controller.hide(WindowInsetsCompat.Type.systemBars())
  }
}
