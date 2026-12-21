package com.decelio.breath;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.os.Build;

/** Notification channel for health reminders (move, water). */
final class HealthChannel {
    static void ensure(Context c) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager m = c.getSystemService(NotificationManager.class);
        if (m != null && m.getNotificationChannel("breath_health") == null)
            m.createNotificationChannel(new NotificationChannel("breath_health", "Health reminders", NotificationManager.IMPORTANCE_DEFAULT));
    }
}
