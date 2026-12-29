import UIKit
import Capacitor
import FirebaseCore
import FirebaseMessaging

class AppDelegate: NSObject, UIApplicationDelegate, MessagingDelegate {

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        FirebaseApp.configure()
        Messaging.messaging().delegate = self
        return true
    }

    // The server sends through Firebase, so it needs this app's Firebase
    // installation id (FID), not the raw APNs token. Hand APNs to Firebase and
    // register; the id arrives in messaging(_:didReceiveRegistration:) below.
    // Needs FirebaseAppDelegateProxyEnabled = NO in Info.plist: with Firebase's
    // swizzling on, the registration event never fires under Capacitor 9's
    // SwiftUI app.
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        Messaging.messaging().apnsToken = deviceToken
        Messaging.messaging().register { error in
            if let error = error {
                NotificationCenter.default.post(
                    name: .capacitorDidFailToRegisterForRemoteNotifications,
                    object: error
                )
            }
        }
    }

    // Passes the id to @capacitor/push-notifications, which accepts a String:
    // its "registration" event then carries the id, as it does on Android.
    // Needs FirebaseMessagingInstallationIdEnabled = YES in Info.plist.
    func messaging(_ messaging: Messaging, didReceiveRegistration installationId: String?) {
        guard let installationId = installationId else { return }
        NotificationCenter.default.post(
            name: .capacitorDidRegisterForRemoteNotifications,
            object: installationId
        )
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(
            name: .capacitorDidFailToRegisterForRemoteNotifications,
            object: error
        )
    }

    func application(
        _ application: UIApplication,
        configurationForConnecting connectingSceneSession: UISceneSession,
        options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: nil, sessionRole: connectingSceneSession.role)
        configuration.delegateClass = SceneDelegate.self
        return configuration
    }

    func application(
        _ application: UIApplication,
        supportedInterfaceOrientationsFor window: UIWindow?
    ) -> UIInterfaceOrientationMask {
        ApplicationDelegateProxy.shared.application(application, supportedInterfaceOrientationsFor: window)
    }
}
