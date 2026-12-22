package com.decelio.breath;

import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

/** decelio.com inside the app: no browser and no browser sign-in in between. Any other address opens outside. */
public class WebActivity extends AppCompatActivity {
    static boolean own(Uri u) {
        String h = u == null ? null : u.getHost();
        return u != null && "https".equals(u.getScheme()) && ("decelio.com".equals(h) || "www.decelio.com".equals(h));
    }

    private WebView web;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Uri u = getIntent().getData();
        if (!own(u)) { finish(); return; }
        LinearLayout root = new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL); root.setBackgroundColor(Color.parseColor("#F6F2E7"));
        LinearLayout bar = new LinearLayout(this); bar.setGravity(Gravity.CENTER_VERTICAL);
        int dp = Math.round(getResources().getDisplayMetrics().density);
        Button x = new Button(this, null, android.R.attr.borderlessButtonStyle); x.setText("✕"); x.setTextSize(20); x.setTextColor(Color.parseColor("#28603F"));
        x.setContentDescription(getString(android.R.string.cancel)); x.setOnClickListener(v -> finish());
        TextView title = new TextView(this); title.setText("decelio.com"); title.setTextSize(16); title.setTextColor(Color.parseColor("#1D2A20"));
        bar.addView(x, new LinearLayout.LayoutParams(56 * dp, 52 * dp)); bar.addView(title);
        web = new WebView(this); web.getSettings().setJavaScriptEnabled(true); web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false); web.getSettings().setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (own(r.getUrl())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception ignored) { }
                return true;
            }
        });
        root.addView(bar); root.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(root);
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, wi) -> {
            Insets s = wi.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            v.setPadding(s.left, s.top, s.right, s.bottom); return WindowInsetsCompat.CONSUMED;
        });
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() { if (web.canGoBack()) web.goBack(); else finish(); }
        });
        web.loadUrl(u.toString());
    }

    @Override protected void onDestroy() { if (web != null) web.destroy(); super.onDestroy(); }
}
