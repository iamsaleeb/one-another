package com.oneanother.mobile;

import androidx.annotation.NonNull;
import com.capacitorjs.plugins.pushnotifications.MessagingService;
import com.capacitorjs.plugins.pushnotifications.PushNotificationsPlugin;

// Takes the place of the plugin's own service in AndroidManifest.xml, which
// only knows about tokens. Received pushes are still handled by the plugin.
public class AppMessagingService extends MessagingService {

    // Hands the installation id to the plugin's "registration" event, where the
    // app listens on both platforms.
    @Override
    public void onRegistered(@NonNull String installationId) {
        super.onRegistered(installationId);
        PushNotificationsPlugin.onNewToken(installationId);
    }

    // A token must never reach that event: the server only takes ids.
    @Override
    public void onNewToken(@NonNull String token) {}
}
