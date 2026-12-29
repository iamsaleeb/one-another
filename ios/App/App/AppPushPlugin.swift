import UIKit
import Capacitor

// The parts of push that @capacitor/push-notifications can't do.
// AppPushPlugin.java is the same on Android, and app-push.ts the other end.
@objc(AppPushPlugin)
class AppPushPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "AppPushPlugin"
    let jsName = "AppPush"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "register", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise)
    ]

    // Apple answers with an APNs token, which AppDelegate turns into a
    // Firebase installation id.
    @objc func register(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            UIApplication.shared.registerForRemoteNotifications()
            call.resolve()
        }
    }

    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let url = URL(string: UIApplication.openNotificationSettingsURLString) else {
                call.reject("No notification settings to open")
                return
            }
            UIApplication.shared.open(url) { opened in
                if opened {
                    call.resolve()
                } else {
                    call.reject("Could not open notification settings")
                }
            }
        }
    }
}
