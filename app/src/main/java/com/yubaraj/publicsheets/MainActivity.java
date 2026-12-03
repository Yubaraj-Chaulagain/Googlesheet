package com.yubaraj.publicsheets;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.widget.TextView;
import android.widget.LinearLayout;
import android.graphics.Color;
import android.view.Gravity;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.content.Context;
import android.view.ViewGroup;

public class MainActivity extends Activity {
    // Paste the deployed Apps Script Web App URL ending in /exec here.
    private static final String APP_URL = "https://script.google.com/macros/s/AKfycbyB-3lD5o_6B1AA59WxgjcLp0n7D5bTbzrc5hcNGjGCOjxk7kfnGVV5Pi1gy2YriqqhNQ/exec";
    private WebView web;

    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (!isOnline()) { showMessage("No Internet connection"); return; }
        if (APP_URL.startsWith("PASTE_") || !APP_URL.startsWith("https://")) {
            showMessage("App setup required. Admin must connect the Google Web App URL.");
            return;
        }
        try {
            web = new WebView(this);
            web.setLayoutParams(new ViewGroup.LayoutParams(-1,-1));
            web.getSettings().setJavaScriptEnabled(true);
            web.getSettings().setDomStorageEnabled(true);
            web.getSettings().setDatabaseEnabled(true);
            web.setWebViewClient(new WebViewClient() {
                @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                    if (request.isForMainFrame()) showMessage("Unable to load app. Check Internet or Web App deployment.");
                }
            });
            web.setWebChromeClient(new WebChromeClient());
            setContentView(web);
            web.loadUrl(APP_URL);
        } catch (Exception e) {
            showMessage("App could not start: " + e.getMessage());
        }
    }
    private boolean isOnline() {
        try {
            ConnectivityManager cm=(ConnectivityManager)getSystemService(Context.CONNECTIVITY_SERVICE);
            NetworkCapabilities nc=cm.getNetworkCapabilities(cm.getActiveNetwork());
            return nc!=null && (nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                || nc.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)
                || nc.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET));
        } catch(Exception e) { return false; }
    }
    private void showMessage(String s) {
        TextView tv=new TextView(this); tv.setText(s); tv.setTextSize(18);
        tv.setTextColor(Color.DKGRAY); tv.setGravity(Gravity.CENTER); tv.setPadding(24,24,24,24);
        LinearLayout box=new LinearLayout(this); box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(Color.WHITE); box.addView(tv,new LinearLayout.LayoutParams(-1,-2));
        setContentView(box);
    }
    @Override public void onBackPressed() {
        if(web!=null && web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
}
