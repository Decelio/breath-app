package com.decelio.breath;

import android.Manifest;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.core.content.ContextCompat;

/**
 * After a reboot or an app update: keep the background step logging going, and Android has forgotten the activity-transition request, so ask for it again.
 */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        String a = intent.getAction();
        boolean boot = Intent.ACTION_BOOT_COMPLETED.equals(a), updated = Intent.ACTION_MY_PACKAGE_REPLACED.equals(a);
        if (!boot && !updated) return;
        try { StepWorker.schedule(ctx); } catch (Exception ignored) { }
        try { HealthAlarm.planAll(ctx); } catch (Exception ignored) { }
        if (!AutoDetectPlugin.prefs(ctx).getBoolean("enabled", false)) return;
        if (Build.VERSION.SDK_INT >= 29 && ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACTIVITY_RECOGNITION) != PackageManager.PERMISSION_GRANTED) return;
        // Google's service cleans up after an update too, sometimes after us: StepWorker asks once more two minutes later
        try { StepWorker.soon(ctx, 2); } catch (Exception ignored) { }
        final PendingResult hold = goAsync();
        try { AutoDetectPlugin.requestUpdates(ctx).addOnCompleteListener(r -> { try { AutoDetectPlugin.note(ctx, r); } finally { hold.finish(); } }); } catch (Exception e) { hold.finish(); }
    }
}
