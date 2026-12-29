package com.decelio.breath;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.appupdate.AppUpdateInfo;
import com.google.android.play.core.appupdate.AppUpdateManager;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.appupdate.AppUpdateOptions;
import com.google.android.play.core.install.InstallStateUpdatedListener;
import com.google.android.play.core.install.model.AppUpdateType;
import com.google.android.play.core.install.model.InstallStatus;
import com.google.android.play.core.install.model.UpdateAvailability;

/**
 * A new version in Google Play: it loads while Breath goes on (a walk is never interrupted), and is put in place only after a tap.
 * Only Google Play itself brings the new version; Breath never fetches an app from anywhere else.
 */
@CapacitorPlugin(name = "BreathUpdate")
public class UpdatePlugin extends Plugin {
    private AppUpdateManager manager;
    private AppUpdateInfo last;
    private final InstallStateUpdatedListener listener = s -> { if (s.installStatus() == InstallStatus.DOWNLOADED) tell("ready"); };

    @Override
    public void load() { manager = AppUpdateManagerFactory.create(getContext()); manager.registerListener(listener); }

    @Override
    protected void handleOnDestroy() { if (manager != null) manager.unregisterListener(listener); }

    private void tell(String state) { JSObject r = new JSObject(); r.put("state", state); notifyListeners("update", r); }

    @PluginMethod
    public void check(PluginCall call) {
        manager.getAppUpdateInfo().addOnSuccessListener(i -> {
            last = i; JSObject r = new JSObject(); r.put("code", i.availableVersionCode());
            r.put("state", i.installStatus() == InstallStatus.DOWNLOADED ? "ready" : i.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE && i.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE) ? "new" : "none");
            call.resolve(r);
        }).addOnFailureListener(e -> call.reject("play"));
    }

    @PluginMethod
    public void start(PluginCall call) {
        AppUpdateInfo i = last; last = null;   // Google lets each answer be used once
        if (i == null || getActivity() == null) { call.reject("check"); return; }
        manager.startUpdateFlow(i, getActivity(), AppUpdateOptions.newBuilder(AppUpdateType.FLEXIBLE).build()).addOnSuccessListener(c -> call.resolve()).addOnFailureListener(e -> call.reject("play"));
    }

    @PluginMethod
    public void finish(PluginCall call) { manager.completeUpdate().addOnSuccessListener(v -> call.resolve()).addOnFailureListener(e -> call.reject("play")); }
}
