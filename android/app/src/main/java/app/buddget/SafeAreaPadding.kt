package app.buddget

import android.app.Activity
import android.view.View
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

/**
 * Keeps the WebView clear of the system bars, cutout and keyboard by padding the content view, on every WebView version and
 * every page load. Capacitor's SystemBars (disabled for insets in capacitor.config.ts) instead picks between padding and
 * passing the insets to CSS from a check of the viewport tag at page commit, and after a hard navigation the header could
 * end up under the status bar with `env(safe-area-inset-top)` at 0.
 *
 * The padding goes on `android.R.id.content`, never the DecorView: a window background change (SystemBarBackgroundPlugin,
 * SystemBars.setStyle) makes the DecorView recompute its own padding from the drawable, which wipes ours to 0.
 */
object SafeAreaPadding {
    fun install(activity: Activity) {
        val decor = activity.window.decorView
        val content = decor.findViewById<View>(android.R.id.content)
        ViewCompat.setOnApplyWindowInsetsListener(decor) { _, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            val keyboard = insets.isVisible(WindowInsetsCompat.Type.ime())
            content.setPadding(bars.left, bars.top, bars.right, if (keyboard) ime.bottom else bars.bottom)
            // Zeroed rather than CONSUMED, which stops WebView recalculating its own insets (chromium 461332423).
            WindowInsetsCompat.Builder(insets)
                .setInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout(), Insets.NONE)
                .build()
        }
        ViewCompat.requestApplyInsets(decor)
    }
}
