package com.oneanother.app;

import android.os.Bundle;
import android.webkit.CookieManager;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Draw behind the status and navigation bars on every Android
        // version, not just 15+. SystemBars (insetsHandling "native") needs
        // this, and then hands the real insets to env(safe-area-inset-*) in
        // the WebView. Capacitor 9's template does the same in MainActivity.
        EdgeToEdge.enable(this);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onStop() {
        super.onStop();
        // Flush the WebView CookieManager to disk so that cookie deletions
        // (e.g. on logout) are persisted before the process is killed.
        // Without this, the session cookie survives a cold app restart even
        // after the server has cleared it via Set-Cookie: Max-Age=0.
        CookieManager.getInstance().flush();
    }
}
