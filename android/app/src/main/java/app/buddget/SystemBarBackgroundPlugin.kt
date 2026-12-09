package app.buddget

import android.graphics.Color
import android.graphics.drawable.ColorDrawable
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
        bridge.executeOnMainThread {
            activity.window.setBackgroundDrawable(ColorDrawable(color))
            activity.window.decorView.setBackgroundColor(color)
            call.resolve()
        }
    }
}
