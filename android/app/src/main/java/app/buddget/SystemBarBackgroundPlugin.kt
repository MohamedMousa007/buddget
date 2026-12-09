package app.buddget

import android.app.Activity
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.view.View
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * Under edge-to-edge (targetSdk 35+) the status and gesture bars are transparent and StatusBar.setBackgroundColor is a no-op,
 * so the strips show the window background, which follows the OS theme. This paints that background in the app theme colour.
 */
@CapacitorPlugin(name = "SystemBarBackground")
class SystemBarBackgroundPlugin : Plugin() {
    @PluginMethod
    fun setColor(call: PluginCall) {
        val color = try {
            Color.parseColor(call.getString("color") ?: "")
        } catch (e: IllegalArgumentException) {
            call.reject("Invalid colour")
            return
        }
        lastColor = color
        bridge.executeOnMainThread {
            repaint(activity)
            call.resolve()
        }
    }

    companion object {
        private var lastColor: Int? = null

        /** Posted, so it lands after the SystemBars plugin's own repaint with the OS theme colour. */
        fun repaint(activity: Activity) {
            val color = lastColor ?: return
            val decor = activity.window.decorView
            decor.post {
                activity.window.setBackgroundDrawable(ColorDrawable(color))
                decor.setBackgroundColor(color)
                decor.findViewById<View>(android.R.id.content)?.setBackgroundColor(color)
            }
        }
    }
}
