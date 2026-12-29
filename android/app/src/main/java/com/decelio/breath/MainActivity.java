package com.decelio.breath;

import android.os.Bundle;
import android.view.ViewGroup.MarginLayoutParams;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(StepCounterPlugin.class);
        registerPlugin(AutoDetectPlugin.class);
        registerPlugin(MotionPlugin.class);
        registerPlugin(CalendarPlugin.class);
        registerPlugin(SystemPlugin.class);
        registerPlugin(VoicePlugin.class);
        registerPlugin(RoutePlugin.class);
        registerPlugin(ContactsPlugin.class);
        registerPlugin(UpdatePlugin.class);
        super.onCreate(savedInstanceState);
        keepAboveKeyboard();
    }

    /**
     * Edge-to-edge (Android 15) stops the screen from shrinking when the keyboard opens, so the chat box ended up under it.
     * Same margins as Capacitor's own handler, but the bottom one also follows the keyboard.
     */
    private void keepAboveKeyboard() {
        WebView wv = getBridge() == null ? null : getBridge().getWebView();
        if (wv == null) return;
        ViewCompat.setOnApplyWindowInsetsListener(wv, (v, wi) -> {
            Insets bars = wi.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = wi.getInsets(WindowInsetsCompat.Type.ime());
            MarginLayoutParams mlp = (MarginLayoutParams) v.getLayoutParams();
            mlp.leftMargin = bars.left; mlp.rightMargin = bars.right; mlp.topMargin = bars.top;
            mlp.bottomMargin = Math.max(bars.bottom, ime.bottom);
            v.setLayoutParams(mlp);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(wv);
    }
}
