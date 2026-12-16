package com.decelio.breath;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

/** Health Connect shows this when a user asks why Breath wants step data: we open the privacy policy. */
public class HealthRationaleActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://decelio.com/privacy.html"))); } catch (Exception ignored) { }
        finish();
    }
}
