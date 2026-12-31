package com.oneanother.mobile;

import android.content.Intent;
import android.provider.Settings;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.firebase.messaging.FirebaseMessaging;

// The parts of push that @capacitor/push-notifications can't do yet: its
// register() asks Firebase for a token, which Firebase has deprecated in favour
// of installation ids (FIDs). app-push.ts is the other end.
@CapacitorPlugin(name = "AppPush")
public class AppPushPlugin extends Plugin {

    // The id arrives in AppMessagingService.onRegistered, every time.
    @PluginMethod
    public void register(PluginCall call) {
        FirebaseMessaging messaging = FirebaseMessaging.getInstance();
        messaging.setAutoInitEnabled(true);
        messaging
            .register()
            .addOnSuccessListener((unused) -> call.resolve())
            .addOnFailureListener((e) -> call.reject(e.getLocalizedMessage(), e));
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(
            Settings.EXTRA_APP_PACKAGE,
            getContext().getPackageName()
        );
        getActivity().startActivity(intent);
        call.resolve();
    }
}
