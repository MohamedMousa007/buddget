package app.buddget

import android.app.Activity
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

/**
 * Keeps the WebView clear of the system bars, cutout and keyboard by padding the window, on every WebView version and
 * every page load. Capacitor's SystemBars (disabled for insets in capacitor.config.ts) instead picks between padding and
 * passing the insets to CSS from a check of the viewport tag at page commit, and after a hard navigation the header could
 * end up under the status bar with `env(safe-area-inset-top)` at 0.
 */
object SafeAreaPadding {
    fun install(activity: Activity) {
        val decor = activity.window.decorView
        ViewCompat.setOnApplyWindowInsetsListener(decor) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            val keyboard = insets.isVisible(WindowInsetsCompat.Type.ime())
            view.setPadding(bars.left, bars.top, bars.right, if (keyboard) ime.bottom else bars.bottom)
            // Zeroed rather than CONSUMED, which stops WebView recalculating its own insets (chromium 461332423).
            WindowInsetsCompat.Builder(insets)
                .setInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout(), Insets.NONE)
                .build()
        }
        reapply(activity)
    }

    /**
     * Asks for a fresh inset pass once the window is up. A cold start straight after a theme switch could come up unpadded
     * because the first pass was missed, and nothing asked again until the keyboard moved.
     */
    fun reapply(activity: Activity) {
        val decor = activity.window.decorView
        decor.post { ViewCompat.requestApplyInsets(decor) }
    }
}
