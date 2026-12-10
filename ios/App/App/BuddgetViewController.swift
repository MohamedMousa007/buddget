import UIKit
import WebKit
import Capacitor

/// Registers in-app-target Capacitor plugins. `packageClassList` in
/// capacitor.config.json is regenerated from node_modules on every
/// `cap sync`, so local plugins must register here instead.
class BuddgetViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(SmsCapacitorPlugin())
    }

    override open func router() -> Router { StaticRouteRouter() }

    private var keyboardVisible = false
    private var contentSizeObservation: NSKeyValueObservation?

    override func viewDidLoad() {
        super.viewDidLoad()
        contentSizeObservation = webView?.scrollView.observe(\.contentSize, options: [.new]) { [weak self] _, _ in
            guard let self = self, !self.keyboardVisible else { return }
            self.clampScrollOffset()
        }
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(keyboardWillShow),
            name: UIResponder.keyboardWillShowNotification,
            object: nil
        )
        disableWebViewZoomAndBounce()
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(contentSizeCategoryChanged),
            name: UIContentSizeCategory.didChangeNotification,
            object: nil
        )
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(keyboardDidHide),
            name: UIResponder.keyboardDidHideNotification,
            object: nil
        )
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }

    /// Pinch-zoom is off, so Dynamic Type is the only way to enlarge text. WKWebView ignores it for CSS
    /// by default; this makes the root font size follow it (16px at the default size, capped at 1.5x so
    /// layouts survive). All text is rem-based, so the whole UI scales with it.
    private var dynamicTypeRootPx: CGFloat {
        min(UIFontMetrics(forTextStyle: .body).scaledValue(for: 16), 16 * 1.5)
    }

    @objc private func contentSizeCategoryChanged() {
        webView?.evaluateJavaScript("document.documentElement.style.fontSize='\(dynamicTypeRootPx)px'")
    }

    /// The keyboard shifts the WKWebView's native scroll offset to reveal the focused field. A hard page load
    /// (sign-in redirect) while it is up keeps that offset on the new, shorter document, and no DOM call can
    /// reset it: the header then sits under the status bar. Clamp it back into the valid range once the keyboard is gone, and again whenever the new page's content size changes (it may lay out after the keyboard hides).
    @objc private func keyboardWillShow() { keyboardVisible = true }

    @objc private func keyboardDidHide() {
        keyboardVisible = false
        clampScrollOffset()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { [weak self] in self?.clampScrollOffset() }
    }

    private func clampScrollOffset() {
        guard let sv = webView?.scrollView else { return }
        let minY = -sv.adjustedContentInset.top
        let maxY = max(minY, sv.contentSize.height - sv.bounds.height + sv.adjustedContentInset.bottom)
        let y = min(max(sv.contentOffset.y, minY), maxY)
        if y != sv.contentOffset.y { sv.setContentOffset(CGPoint(x: sv.contentOffset.x, y: y), animated: false) }
    }

    private func disableWebViewZoomAndBounce() {
        guard let wv = webView else { return }
        // Kill pinch-zoom at the scroll-view level — belt-and-suspenders over
        // the viewport maximum-scale=1 meta, which WKWebView sometimes ignores
        // on input focus.
        wv.scrollView.pinchGestureRecognizer?.isEnabled = false
        wv.scrollView.minimumZoomScale = 1.0
        wv.scrollView.maximumZoomScale = 1.0
        // Prevent rubber-band bounce at top/bottom.
        wv.scrollView.bounces = false
        wv.scrollView.alwaysBounceVertical = false
        wv.scrollView.alwaysBounceHorizontal = false
        // Inject CSS as a fallback: stops iOS from auto-zooming inputs.
        let rootSize = WKUserScript(
            source: "document.documentElement.style.fontSize='\(dynamicTypeRootPx)px';",
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        )
        wv.configuration.userContentController.addUserScript(rootSize)
        let css = "* { touch-action: pan-x pan-y; } input, textarea, select { font-size: max(16px, 1em) !important; }"
        let script = WKUserScript(
            source: "var s=document.createElement('style');s.textContent=\(css.debugDescription);document.head.appendChild(s);",
            injectionTime: .atDocumentEnd,
            forMainFrameOnly: true
        )
        wv.configuration.userContentController.addUserScript(script)
    }
}

/// Capacitor's router answers every path without an extension with the ROOT index.html. A hard load of
/// `/reset-password/confirm/` then ran the home page under that URL (no tab bar, content under the status bar).
/// This serves the exported `<route>/index.html` instead.
private struct StaticRouteRouter: Router {
    var basePath: String = ""

    func route(for path: String) -> String {
        guard URL(fileURLWithPath: path).pathExtension.isEmpty else { return basePath + path }
        let trimmed = path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        if !trimmed.isEmpty {
            let page = "\(basePath)/\(trimmed)/index.html"
            if FileManager.default.fileExists(atPath: page) { return page }
        }
        return basePath + "/index.html"
    }
}
