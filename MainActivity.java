package com.yubaraj.publicsheets;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebChromeClient;
import android.widget.TextView;
import android.widget.LinearLayout;
import android.graphics.Color;
import android.view.Gravity;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.content.Context;

public class MainActivity extends Activity {
    // After deploying the Apps Script web app, paste its /exec URL here.
    private static final String APP_URL = "PASTE_DEPLOYED_WEB_APP_URL_HERE";

    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (!isOnline()) { showMessage("No Internet connection"); return; }
        if (APP_URL.startsWith("PASTE_") || !APP_URL.startsWith("https://")) {
            showMessage("URL found bhayena, please contact admin");
            return;
        }
        WebView web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setDatabaseEnabled(true);
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient());
        web.loadUrl(APP_URL);
        setContentView(web);
    }

    private boolean isOnline() {
        ConnectivityManager cm = (ConnectivityManager)getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm == null || cm.getActiveNetwork() == null) return false;
        NetworkCapabilities nc = cm.getNetworkCapabilities(cm.getActiveNetwork());
        return nc != null && (nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                || nc.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)
                || nc.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET));
    }

    private void showMessage(String message) {
        TextView tv = new TextView(this);
        tv.setText(message); tv.setTextSize(20); tv.setTextColor(Color.DKGRAY);
        tv.setGravity(Gravity.CENTER);
        LinearLayout layout = new LinearLayout(this);
        layout.setGravity(Gravity.CENTER); layout.setBackgroundColor(Color.WHITE);
        layout.addView(tv);
        setContentView(layout);
    }

    @Override public void onBackPressed() {
        // Default Android back behavior.
        super.onBackPressed();
    }
}
