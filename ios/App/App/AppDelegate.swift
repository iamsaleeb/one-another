import UIKit
import Capacitor
import FirebaseCore
import FirebaseMessaging

class AppDelegate: NSObject, UIApplicationDelegate {

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        FirebaseApp.configure()
        return true
    }

    // The server sends through Firebase, so it needs an FCM registration
    // token, not the raw APNs token. Hand APNs to Firebase, then pass the FCM
    // token it returns to @capacitor/push-notifications, which accepts a
    // String: its "registration" event then carries the FCM token on iOS,
    // as it already does on Android. Needs FirebaseAppDelegateProxyEnabled
    // = NO in Info.plist: with Firebase's swizzling on, the registration
    // event never fires under Capacitor 9's SwiftUI app.
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        Messaging.messaging().apnsToken = deviceToken
        Messaging.messaging().token { token, error in
            if let error = error {
                NotificationCenter.default.post(
                    name: .capacitorDidFailToRegisterForRemoteNotifications,
                    object: error
                )
            } else if let token = token {
                NotificationCenter.default.post(
                    name: .capacitorDidRegisterForRemoteNotifications,
                    object: token
                )
            }
        }
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(
            name: .capacitorDidFailToRegisterForRemoteNotifications,
            object: error
        )
    }
}
