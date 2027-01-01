package com.decelio.breath;

import android.Manifest;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * Small system helpers: ask for the microphone (voice messages) the Android way before the web view records,
 * and open Breath's notification or app settings page when a permission was turned off.
 */
@CapacitorPlugin(name = "BreathSystem", permissions = { @Permission(alias = "mic", strings = { Manifest.permission.RECORD_AUDIO }) })
public class SystemPlugin extends Plugin {
    /** The strips behind the clock and the gesture bar take the colour of the screen. */
    @PluginMethod
    public void bars(PluginCall call) {
        final int c = android.graphics.Color.parseColor(call.getString("color", "#F4F1E6")); final boolean dark = Boolean.TRUE.equals(call.getBoolean("dark", false));
        getActivity().runOnUiThread(() -> {
            android.view.Window w = getActivity().getWindow(); w.getDecorView().setBackgroundColor(c);
            android.view.View v = getBridge().getWebView(); if (v != null && v.getParent() instanceof android.view.View) ((android.view.View) v.getParent()).setBackgroundColor(c);
            if (android.os.Build.VERSION.SDK_INT < 35) { w.setStatusBarColor(c); w.setNavigationBarColor(c); }
            androidx.core.view.WindowInsetsControllerCompat k = androidx.core.view.WindowCompat.getInsetsController(w, w.getDecorView()); k.setAppearanceLightStatusBars(!dark); k.setAppearanceLightNavigationBars(!dark);
            call.resolve();
        });
    }

    /** Which shop installed Breath: an app from Google Play must not send people to an APK beside the store. */
    @PluginMethod
    public void source(PluginCall call) {
        String s = null; android.content.pm.PackageManager m = getContext().getPackageManager(); String me = getContext().getPackageName();
        try { s = android.os.Build.VERSION.SDK_INT >= 30 ? m.getInstallSourceInfo(me).getInstallingPackageName() : m.getInstallerPackageName(me); } catch (Exception e) { /* unknown: like an APK */ }
        JSObject r = new JSObject(); r.put("play", "com.android.vending".equals(s)); r.put("maker", android.os.Build.MANUFACTURER); call.resolve(r);
    }

    @PluginMethod
    public void micState(PluginCall call) {
        JSObject r = new JSObject(); r.put("mic", getPermissionState("mic").toString()); call.resolve(r);
    }

    @PluginMethod
    public void requestMic(PluginCall call) {
        if (getPermissionState("mic") == PermissionState.GRANTED) { micState(call); return; }
        requestPermissionForAlias("mic", call, "micDone");
    }

    @PermissionCallback
    private void micDone(PluginCall call) { micState(call); }

    /** The chat was opened in the app: its notification goes away (all of them when chat is missing). */
    /** Health reminder "time to move" (checked by StepWorker in the background). */
    @PluginMethod
    public void setMoveReminder(PluginCall call) {
        MoveReminder.configure(getContext(), call.getBoolean("on", false), call.getInt("minutes", 60), call.getInt("from", 9), call.getInt("to", 20),
            call.getString("title", "Time to move"), call.getString("body", "Stand up and walk a little."));
        call.resolve();
    }

    /** Water and daily walk reminders: a list of daily times, and the words on the snooze buttons. */
    @PluginMethod
    public void setHealthAlarms(PluginCall call) {
        org.json.JSONArray l = call.getArray("items"); HealthAlarm.set(getContext(), l == null ? new org.json.JSONArray() : l, call.getString("m15", "In 15 min"), call.getString("h1", "In 1 hour"), call.getString("no", "Dismiss"), call.getInt("goal", 0), call.getString("lang"));
        call.resolve();
    }

    /** The apps of the usual watches on this phone and whether they may write steps into Health Connect. */
    @PluginMethod
    public void watchApps(PluginCall call) { call.resolve(WatchApps.list(getContext())); }

    @PluginMethod
    public void openWatchApp(PluginCall call) { if (WatchApps.open(getContext(), call.getString("id", ""))) call.resolve(); else call.reject("no_app"); }

    /** Steps go to the server also while the app is closed (HandIn). Without a key: no more. */
    @PluginMethod
    public void setHandIn(PluginCall call) {
        HandIn.set(getContext(), call.getString("url"), call.getString("anon"), call.getString("key"), (long) call.getData().optDouble("seen", 0d), Boolean.TRUE.equals(call.getBoolean("ways", false)));
        call.resolve();
    }

    /** From the page a tapped reminder opens: later (mins), or not before `until`. */
    @PluginMethod
    public void snoozeReminder(PluginCall call) {
        int id = call.getInt("id", 0); if (id == 0) { call.reject("id"); return; }
        double until = call.getData().optDouble("until", 0d); /* milliseconds arrive as a long, which getDouble() does not read */ if (until > 0) HealthAlarm.mute(getContext(), id, (long) until); else HealthAlarm.later(getContext(), id, Math.max(1, call.getInt("mins", 15)), null, null);
        call.resolve();
    }

    /** Reminders that were due in the last three days and never rang. */
    @PluginMethod
    public void careMissed(PluginCall call) { if (Boolean.TRUE.equals(call.getBoolean("clear", false))) HealthAlarm.prefs(getContext()).edit().remove("missed").apply(); JSObject r = new JSObject(); r.put("n", HealthAlarm.missedLately(getContext(), System.currentTimeMillis())); call.resolve(r); }

    /** The phone's side of the full report (admin panel). It reads the sensor list, jobs and permissions, so never on the main thread. */
    @PluginMethod
    public void report(PluginCall call) { getBridge().execute(() -> { try { call.resolve(new JSObject(PhoneReport.make(getContext()).toString())); } catch (Exception e) { call.reject("report_failed"); } }); }

    @PluginMethod
    public void clearChat(PluginCall call) { ChatNotifier.clear(getContext(), call.getString("chat")); call.resolve(); }

    /** What was seen inside Breath leaves the notification bar too (1.0.50): "social" = everything the server sent except chats, "detected" = "you walked ...". */
    @PluginMethod
    public void clearSeen(PluginCall call) { ChatNotifier.clearSeen(getContext(), call.getString("what", "social")); call.resolve(); }

    /** The share picture written by the app: only a file inside Breath's own cache folder is accepted. */
    private File cacheFile(PluginCall call) throws Exception {
        String u = call.getString("uri", "");
        File f = new File(String.valueOf(Uri.parse(u).getPath())).getCanonicalFile();
        if (!f.isFile() || !f.getPath().startsWith(getContext().getCacheDir().getCanonicalPath() + File.separator)) throw new IllegalArgumentException("bad_file");
        return f;
    }

    private Uri shareUri(PluginCall call) throws Exception {
        return FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", cacheFile(call));
    }

    /** Opens one app's own share screen (Instagram: story, post or message; WhatsApp: chats and status). */
    @PluginMethod
    public void shareTo(PluginCall call) {
        try {
            Uri uri = shareUri(call);
            Intent i = new Intent(Intent.ACTION_SEND).setType(call.getString("mime", "image/png")).setPackage(call.getString("pkg"))
                .putExtra(Intent.EXTRA_STREAM, uri).putExtra(Intent.EXTRA_TEXT, call.getString("text", ""))
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            i.setClipData(ClipData.newRawUri("Breath", uri));
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) { call.reject("no_app"); }
    }

    @PluginMethod
    public void copyImage(PluginCall call) {
        try {
            ClipboardManager cm = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
            cm.setPrimaryClip(ClipData.newUri(getContext().getContentResolver(), "Breath", shareUri(call)));
            call.resolve();
        } catch (Exception e) { call.reject("copy_failed"); }
    }

    /** Saves to Pictures/Breath. Android 10+ needs no permission; older phones use the share sheet instead. */
    @PluginMethod
    public void saveImage(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) { call.reject("old_android"); return; }
        ContentResolver cr = getContext().getContentResolver();
        Uri item = null;
        try {
            File f = cacheFile(call);
            String mime = call.getString("mime", "image/png");
            boolean film = mime.startsWith("video/");
            ContentValues v = new ContentValues();
            v.put(MediaStore.Images.Media.DISPLAY_NAME, call.getString("name", "Breath.png"));
            v.put(MediaStore.Images.Media.MIME_TYPE, mime);
            v.put(MediaStore.Images.Media.RELATIVE_PATH, (film ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES) + "/Breath");
            v.put(MediaStore.Images.Media.IS_PENDING, 1);
            item = cr.insert(film ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            if (item == null) throw new IllegalStateException("no_item");
            try (InputStream in = new FileInputStream(f); OutputStream out = cr.openOutputStream(item)) {
                if (out == null) throw new IllegalStateException("no_stream");
                byte[] b = new byte[16384]; int n;
                while ((n = in.read(b)) > 0) out.write(b, 0, n);
            }
            v.clear(); v.put(MediaStore.Images.Media.IS_PENDING, 0); cr.update(item, v, null, null);
            call.resolve();
        } catch (Exception e) { if (item != null) cr.delete(item, null, null); call.reject("save_failed"); }
    }

    /** Breath's and Decelio's own website, shown inside the app. */
    @PluginMethod
    public void openWeb(PluginCall call) {
        Uri u = Uri.parse(call.getString("url", ""));
        if (!WebActivity.own(u)) { call.reject("other_site"); return; }
        getActivity().startActivity(new Intent(getContext(), WebActivity.class).setData(u));
        call.resolve();
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        String what = call.getString("what", "app");
        String pkg = getContext().getPackageName();
        Intent i;
        if ("notifications".equals(what) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, pkg);
        } else {
            i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
        }
        // Xiaomi, Redmi, Poco: an app without "Autostart" gets no alarms once it was swiped away. Where that page is missing, the page of the app.
        if ("autostart".equals(what)) try { getContext().startActivity(new Intent().setClassName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); call.resolve(); return; } catch (Exception e) { /* go on with the page of the app */ }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { getContext().startActivity(i); call.resolve(); } catch (Exception e) { call.reject("no_settings"); }
    }
}
