package com.decelio.breath;

import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.PowerManager;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.WorkInfo;
import androidx.work.WorkManager;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONObject;

/** The phone's side of the full report (1.0.61, the owner's wish): is it Breath, the system or the hardware? No names, no places, nothing of other apps. Never on the main thread. */
final class PhoneReport {
    private interface Part { void fill(JSONObject o) throws Exception; }
    /** One part that fails on some phone must not cost the others. */
    private static void part(JSONObject all, String name, Part p) { JSONObject o = new JSONObject(); try { try { p.fill(o); } catch (Exception | LinkageError e) { o.put("error", String.valueOf(e)); } all.put(name, o); } catch (org.json.JSONException ignored) { } }

    static JSONObject make(Context c) {
        final JSONObject r = new JSONObject(); final PackageManager pm = c.getPackageManager(); final String me = c.getPackageName();
        part(r, "phone", o -> {
            o.put("maker", Build.MANUFACTURER).put("model", Build.MODEL).put("android", Build.VERSION.RELEASE).put("sdk", Build.VERSION.SDK_INT).put("patch", Build.VERSION.SECURITY_PATCH).put("system", Build.DISPLAY);
            o.put("profile", android.os.Process.myUid() / 100000).put("up_h", android.os.SystemClock.elapsedRealtime() / 3600000L).put("boots", StepStore.bootNo(c)).put("free_mb", c.getFilesDir().getUsableSpace() / 1048576L);
            ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo(); ActivityManager am = c.getSystemService(ActivityManager.class); if (am != null) { am.getMemoryInfo(m); o.put("ram_mb", m.totalMem / 1048576L).put("ram_free_mb", m.availMem / 1048576L); }
        });
        part(r, "app", o -> {
            PackageInfo p = pm.getPackageInfo(me, 0); o.put("installed", p.firstInstallTime).put("updated", p.lastUpdateTime);
            o.put("from", Build.VERSION.SDK_INT >= 30 ? pm.getInstallSourceInfo(me).getInstallingPackageName() : pm.getInstallerPackageName(me));
            PackageInfo w = android.webkit.WebView.getCurrentWebViewPackage(); if (w != null) o.put("webview", w.versionName);
            try { o.put("play_services", pm.getPackageInfo("com.google.android.gms", 0).versionName); } catch (PackageManager.NameNotFoundException e) { o.put("play_services", "none"); }
        });
        part(r, "battery", o -> {
            PowerManager p = c.getSystemService(PowerManager.class); if (p != null) o.put("unrestricted", p.isIgnoringBatteryOptimizations(me)).put("saver", p.isPowerSaveMode()).put("dozing", p.isDeviceIdleMode());
            if (Build.VERSION.SDK_INT >= 28) { ActivityManager am = c.getSystemService(ActivityManager.class); if (am != null) o.put("background_forbidden", am.isBackgroundRestricted()); android.app.usage.UsageStatsManager u = c.getSystemService(android.app.usage.UsageStatsManager.class); if (u != null) o.put("bucket", u.getAppStandbyBucket()); }
        });
        part(r, "notices", o -> {
            o.put("allowed", NotificationManagerCompat.from(c).areNotificationsEnabled()); NotificationManager m = c.getSystemService(NotificationManager.class); if (m == null) return;
            o.put("do_not_disturb", m.getCurrentInterruptionFilter() != NotificationManager.INTERRUPTION_FILTER_ALL); JSONObject ch = new JSONObject(); for (NotificationChannel x : m.getNotificationChannels()) ch.put(x.getId(), x.getImportance()); o.put("channels", ch);   // 0 = switched off in the phone's settings
        });
        part(r, "allowed", o -> { for (String p : new String[] { "ACTIVITY_RECOGNITION", "ACCESS_FINE_LOCATION", "ACCESS_BACKGROUND_LOCATION", "POST_NOTIFICATIONS", "RECORD_AUDIO", "CAMERA" }) o.put(p, pm.checkPermission("android.permission." + p, me) == PackageManager.PERMISSION_GRANTED); });
        part(r, "sensors", o -> { SensorManager s = c.getSystemService(SensorManager.class); if (s == null) return; for (int t : new int[] { Sensor.TYPE_STEP_COUNTER, Sensor.TYPE_STEP_DETECTOR, Sensor.TYPE_ACCELEROMETER, Sensor.TYPE_PRESSURE }) { Sensor x = s.getDefaultSensor(t); o.put("" + t, x == null ? "none" : x.getName() + " / " + x.getVendor()); } });
        part(r, "reminders", o -> {
            JSONArray l = HealthAlarm.list(c), out = new JSONArray(); long now = System.currentTimeMillis();
            for (int i = 0; i < l.length(); i++) { JSONObject x = l.optJSONObject(i); int id = x.optInt("id"); out.put(id + " " + x.optInt("hour") + ":" + (x.optInt("minute") < 10 ? "0" : "") + x.optInt("minute") + (HealthAlarm.waits(c, id) ? " waiting" : " LOST") + (HealthAlarm.muted(c, id, now) ? " muted today" : "")); }
            o.put("daily", out); SharedPreferences m = c.getSharedPreferences(MoveReminder.PREFS, Context.MODE_PRIVATE);
            o.put("sitting", m.getBoolean("on", false) ? m.getInt("mins", 60) + " min, " + m.getInt("from", 9) + " to " + m.getInt("to", 20) + (HealthAlarm.muted(c, MoveReminder.NOTIF_ID, now) ? ", muted today" : "") : "off"); o.put("sitting_last", m.getLong("notified", 0)); o.put("log", CareLog.all(c));
        });
        part(r, "work", o -> { for (String n : new String[] { "breath_steps", "breath_soon", "breath_gone" }) { JSONArray a = new JSONArray(); for (WorkInfo w : WorkManager.getInstance(c).getWorkInfosForUniqueWork(n).get(4, TimeUnit.SECONDS)) a.put(w.getState() + " tries " + w.getRunAttemptCount()); o.put(n, a); } });
        // who ended Breath lately: the person (swiped away, "force stop"), the system for memory or battery, or a fault of its own
        if (Build.VERSION.SDK_INT >= 30) part(r, "ends", o -> { ActivityManager am = c.getSystemService(ActivityManager.class); JSONArray a = new JSONArray(); if (am != null) for (ApplicationExitInfo x : am.getHistoricalProcessExitReasons(null, 0, 12)) a.put(new JSONArray().put(x.getTimestamp()).put(x.getReason()).put(x.getImportance()).put(String.valueOf(x.getDescription()))); o.put("list", a); });
        return r;
    }
}
