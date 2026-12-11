import UIKit
import Capacitor

/// Required since iOS 26: an app without UIScene lifecycle crashes at launch on iOS 27. Capacitor's proxy turns
/// scene URL and Universal Link callbacks into the notifications its plugins listen for.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }

    /// With scenes, iOS calls this and never AppDelegate.applicationDidEnterBackground, so the drain used to be
    /// scheduled only by the Shortcut itself (BUD-128). Off the main thread: it reads the Keychain queue.
    func sceneDidEnterBackground(_ scene: UIScene) {
        DispatchQueue.global(qos: .utility).async { SmsBackgroundDrain.scheduleIfPending() }
    }
}
