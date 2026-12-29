package com.decelio.breath;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import java.util.TimeZone;

/**
 * Reads the step counter once right after midnight (1.0.52), so that the steps of two days are never mixed. On 29 December one copy of Breath showed 1,469 steps and
 * the other 3,099: the first had been asleep since the evening, and the steps of the morning were shared between both days by a guess.
 */
public class Midnight extends BroadcastReceiver {
    static final int CODE = 4243;

    static void plan(Context c) {
        try {
            AlarmManager am = c.getSystemService(AlarmManager.class); if (am == null) return;
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, HealthAlarm.next(System.currentTimeMillis(), 0, 0, TimeZone.getDefault()) + 5000L,
                PendingIntent.getBroadcast(c, CODE, new Intent(c, Midnight.class).setAction("com.decelio.breath.MIDNIGHT"), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        } catch (Exception ignored) { }
    }

    @Override public void onReceive(Context c, Intent in) {
        plan(c); final PendingResult hold = goAsync();
        new Thread(() -> {
            try { long[] stamp = new long[1]; float v = StepWorker.read(c, stamp, 4); if (v >= 0) StepStore.record(c, v, stamp[0], System.currentTimeMillis()); } catch (Exception ignored) { } finally { hold.finish(); }
        }).start();
    }
}
