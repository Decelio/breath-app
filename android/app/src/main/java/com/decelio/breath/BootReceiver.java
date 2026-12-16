package com.decelio.breath;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** The step counter restarts from 0 after a reboot; note it and keep the background logging going. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (!Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) return;
        StepStore.markReboot(ctx);
        try { StepWorker.schedule(ctx); } catch (Exception ignored) { }
    }
}
