package app.buddget

import android.net.Uri
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import com.getcapacitor.Bridge
import com.getcapacitor.BridgeWebViewClient

/**
 * Capacitor's Android server answers every path whose last segment has no dot with the ROOT index.html, trailing slash or
 * not. A hard load of `/reset-password/confirm/` then ran the home page under that URL (React #418, no header or tabs).
 * This serves the exported `<route>/index.html` instead; the address in the WebView is unchanged.
 */
class StaticRouteWebViewClient(private val bridge: Bridge) : BridgeWebViewClient(bridge) {
    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
        super.shouldInterceptRequest(view, routeRequest(request) ?: request)

    private fun routeRequest(request: WebResourceRequest): WebResourceRequest? {
        val url = request.url
        val path = url.path?.trimEnd('/') ?: return null
        if (url.host != bridge.host || path.isEmpty() || path.substringAfterLast('/').contains('.')) return null
        val file = "$path/index.html"
        return try {
            bridge.context.assets.open("public$file").close()
            Rewritten(request, url.buildUpon().path(file).build())
        } catch (e: java.io.IOException) {
            null
        }
    }

    private class Rewritten(request: WebResourceRequest, private val target: Uri) : WebResourceRequest by request {
        override fun getUrl(): Uri = target
    }
}
