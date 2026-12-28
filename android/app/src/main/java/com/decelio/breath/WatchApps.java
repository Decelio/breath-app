package com.decelio.breath;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;

/**
 * Where do the steps of a watch get stuck? (1.0.47: "when I open Health Connect there is nothing to add")
 * Looks at the apps of the usual watches on this phone: are they here, do they know Health Connect at all, and may they write steps into it.
 * Only the names in the <queries> of the manifest can be seen; nothing leaves the phone.
 */
final class WatchApps {
    static final String WRITE = "android.permission.health.WRITE_STEPS";
    static final String[] KNOWN = { "com.sec.android.app.shealth", "com.samsung.android.app.watchmanager", "com.google.android.apps.fitness", "com.fitbit.FitbitMobile", "com.garmin.android.apps.connectmobile", "com.huami.watch.hmwatchmanager", "com.xiaomi.wearable", "com.mi.health", "com.withings.wiscale2", "fi.polar.polarflow" };

    /** "no" = the app does not know Health Connect, "ask" = it does but may not write steps yet, "ok" = it may, "maybe" = Android 13 and older do not tell. */
    static String state(String[] asked, int[] flags, int sdk) {
        if (asked == null) return "no";
        for (int i = 0; i < asked.length; i++) if (WRITE.equals(asked[i])) return sdk < 34 ? "maybe" : flags != null && i < flags.length && (flags[i] & PackageInfo.REQUESTED_PERMISSION_GRANTED) != 0 ? "ok" : "ask";
        return "no";
    }

    static JSObject list(Context c) {
        PackageManager pm = c.getPackageManager(); JSArray l = new JSArray();
        for (String p : KNOWN) try {
            PackageInfo i = pm.getPackageInfo(p, PackageManager.GET_PERMISSIONS);
            JSObject o = new JSObject(); o.put("id", p); o.put("name", String.valueOf(pm.getApplicationLabel(i.applicationInfo))); o.put("ver", String.valueOf(i.versionName)); o.put("state", state(i.requestedPermissions, i.requestedPermissionsFlags, Build.VERSION.SDK_INT)); l.put(o);
        } catch (PackageManager.NameNotFoundException e) { /* not on this phone */ }
        JSObject r = new JSObject(); r.put("sdk", Build.VERSION.SDK_INT); r.put("maker", Build.MANUFACTURER); r.put("apps", l); return r;
    }

    /** An app of a watch, or the page of Health Connect that belongs to this Android (since 14 a part of the phone's settings, not the app of the Play store). */
    static boolean open(Context c, String id) {
        for (String k : KNOWN) if (k.equals(id)) { Intent i = c.getPackageManager().getLaunchIntentForPackage(id); return i != null && go(c, i); }
        if (Build.VERSION.SDK_INT >= 34 && go(c, new Intent("android.health.connect.action.HEALTH_HOME_SETTINGS"))) return true;
        return go(c, new Intent("androidx.health.ACTION_HEALTH_CONNECT_SETTINGS"));
    }

    private static boolean go(Context c, Intent i) { try { c.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return true; } catch (Exception e) { return false; } }

    private WatchApps() { }
}
