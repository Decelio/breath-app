package com.decelio.breath;

import android.Manifest;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Small system helpers: ask for the microphone (voice messages) the Android way before the web view records,
 * and open Breath's notification or app settings page when a permission was turned off.
 */
@CapacitorPlugin(name = "BreathSystem", permissions = { @Permission(alias = "mic", strings = { Manifest.permission.RECORD_AUDIO }) })
public class SystemPlugin extends Plugin {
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

    @PluginMethod
    public void clearChat(PluginCall call) { ChatNotifier.clear(getContext(), call.getString("chat")); call.resolve(); }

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
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { getContext().startActivity(i); call.resolve(); } catch (Exception e) { call.reject("no_settings"); }
    }
}
