package com.yubaraj.publicsheets;

import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.net.Uri;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebChromeClient;
import android.webkit.ValueCallback;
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
    private static final String APP_URL = "https://script.google.com/macros/s/AKfycbwQR2_YAYMVKG6WH3h936q1hb8BXhqeTNhmCg5M3sGPshb3ZKB5RxMhpoBC5eueD49Cmw/exec";
    private WebView web;
    private ValueCallback<Uri[]> filePathCallback;
    private static final int FILE_CHOOSER_REQUEST_CODE = 4102;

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
            web.setWebChromeClient(new WebChromeClient() {
                @Override
                public boolean onShowFileChooser(WebView view,
                        ValueCallback<Uri[]> filePath,
                        FileChooserParams fileChooserParams) {
                    if (filePathCallback != null) {
                        filePathCallback.onReceiveValue(null);
                    }
                    filePathCallback = filePath;

                    Intent intent;
                    try {
                        intent = fileChooserParams.createIntent();
                    } catch (Exception e) {
                        intent = new Intent(Intent.ACTION_GET_CONTENT);
                        intent.addCategory(Intent.CATEGORY_OPENABLE);
                        intent.setType("image/*");
                    }

                    try {
                        startActivityForResult(intent, FILE_CHOOSER_REQUEST_CODE);
                    } catch (Exception e) {
                        filePathCallback = null;
                        filePath.onReceiveValue(null);
                        showMessage("Photo picker खोल्न सकिएन। Gallery/File Manager उपलब्ध छ कि जाँच गर्नुहोस्।");
                        return false;
                    }
                    return true;
                }
            });
            setContentView(web);
            web.loadUrl(APP_URL);
        } catch (Exception e) {
            showMessage("App could not start: " + e.getMessage());
        }
    }
    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQUEST_CODE) {
            if (filePathCallback != null) {
                Uri[] results = null;
                if (resultCode == Activity.RESULT_OK && data != null) {
                    Uri selected = data.getData();
                    if (selected != null) results = new Uri[]{selected};
                    else if (data.getClipData() != null && data.getClipData().getItemCount() > 0) {
                        int count = data.getClipData().getItemCount();
                        results = new Uri[count];
                        for (int i = 0; i < count; i++) {
                            results[i] = data.getClipData().getItemAt(i).getUri();
                        }
                    }
                }
                filePathCallback.onReceiveValue(results);
                filePathCallback = null;
            }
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
