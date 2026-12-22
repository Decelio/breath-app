package com.decelio.breath;

import android.Manifest;
import android.app.Activity;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognitionService;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;

/**
 * Listening for Breath's voice commands. It tells the app everything as it happens ("voice" events: ready, begin, level, partial, end, final, error)
 * and ends by itself when the person stops talking.
 *
 * Some phones (Xiaomi and others) have a default speech service that never hears anything, so Google's services are tried first,
 * then the phone's default, and at the very end the system's own speech window.
 */
@CapacitorPlugin(name = "BreathVoice")
public class VoicePlugin extends Plugin {
    private static final String[] PREFERRED = { "com.google.android.googlequicksearchbox", "com.google.android.tts", "com.google.android.as" };
    private final Handler main = new Handler(Looper.getMainLooper());
    private final List<ComponentName> services = new ArrayList<>();
    private SpeechRecognizer rec;
    private int attempt, quietTries, session;
    private boolean heard, sound;          // sound: the microphone level moved, so this service does hear something
    private float low, high;
    private final StringBuilder log = new StringBuilder();
    private long t0;

    private SharedPreferences prefs() { return getContext().getSharedPreferences("breath_voice", Context.MODE_PRIVATE); }
    private void note(String x) { if (log.length() < 6000) log.append(System.currentTimeMillis() - t0).append(' ').append(x).append('\n'); }
    private String name() { ComponentName c = attempt < services.size() ? services.get(attempt) : null; return c == null ? "default" : c.getPackageName(); }
    private String lang = "en-GB";

    @PluginMethod
    public void start(PluginCall call) {
        lang = call.getString("lang", "en-GB");
        main.post(() -> {
            findServices(); attempt = 0; quietTries = 0; log.setLength(0); t0 = System.currentTimeMillis(); note("lang " + lang + ", services " + services.size());
            boolean none = services.size() == 1 && !SpeechRecognizer.isRecognitionAvailable(getContext());
            if (none || "window".equals(prefs().getString("best", ""))) { note(none ? "no service" : "window is remembered"); popup(call); return; }
            listen(); call.resolve();
        });
    }

    /** "I'm done talking": what was heard so far becomes the result. */
    @PluginMethod
    public void stop(PluginCall call) { main.post(() -> { if (rec != null) rec.stopListening(); call.resolve(); }); }

    @PluginMethod
    public void cancel(PluginCall call) { main.post(() -> { session++; release(); call.resolve(); }); }

    /** The system's own speech window, for phones where nothing else works. */
    @PluginMethod
    public void window(PluginCall call) { lang = call.getString("lang", lang); main.post(() -> { session++; release(); popup(call); }); }

    private void popup(PluginCall call) {
        note("window");
        send("window", "", 0, null);
        try { startActivityForResult(call, intent().putExtra(RecognizerIntent.EXTRA_PROMPT, "Breath"), "popupDone"); } catch (Exception e) { note("no window: " + e.getClass().getSimpleName()); send("error", "none", 0, null); call.reject("none"); }
    }

    @ActivityCallback
    private void popupDone(PluginCall call, ActivityResult r) {
        ArrayList<String> m = r.getResultCode() == Activity.RESULT_OK && r.getData() != null ? r.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS) : null;
        note("window result " + r.getResultCode() + " words " + (m == null ? 0 : m.size()));
        if (m != null && !m.isEmpty()) { if (!heardBefore) prefs().edit().putString("best", "window").apply(); send("final", m.get(0), 0, m); } else { prefs().edit().remove("best").apply(); send("error", "quiet", 0, null); }
        if (call != null) call.resolve();
    }

    private void findServices() {
        services.clear();
        PackageManager pm = getContext().getPackageManager();
        List<ResolveInfo> found = pm.queryIntentServices(new Intent(RecognitionService.SERVICE_INTERFACE), 0);
        for (String p : PREFERRED) for (ResolveInfo i : found)
            if (i.serviceInfo != null && p.equals(i.serviceInfo.packageName)) services.add(new ComponentName(p, i.serviceInfo.name));
        services.add(null);   // null = whatever the phone uses by default
        String best = prefs().getString("best", "");   // the one that worked last time goes first
        for (int i = 1; i < services.size(); i++) { ComponentName c = services.get(i); if (best.equals(c == null ? "default" : c.getPackageName())) { services.remove(i); services.add(0, c); break; } }
    }

    private Intent intent() {
        return new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang).putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang)
            .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1600L).putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1300L)
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5).putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
    }

    private void release() { if (rec != null) { try { rec.cancel(); rec.destroy(); } catch (Exception ignored) { } rec = null; } }

    private void listen() {
        release(); heard = false; sound = false; low = 99; high = -99; final int me = ++session; ready = false; note("try " + name());
        try {
            ComponentName c = services.get(attempt);
            rec = c == null ? SpeechRecognizer.createSpeechRecognizer(getContext()) : SpeechRecognizer.createSpeechRecognizer(getContext(), c);
            rec.setRecognitionListener(new Listener(me));
            rec.startListening(intent());
        } catch (Exception e) { next("service"); return; }
        // a service that never says "ready" is broken: go on to the next one
        main.postDelayed(() -> { if (me == session && !ready) { note("never ready"); next("service"); } }, 4000);
    }

    // Some services say "ready" and then stay deaf without ever reporting it: no movement in the level for 6 s means the next one gets a chance.
    private void deafCheck(int me) { main.postDelayed(() -> { if (me == session && !heard && !sound) { note("deaf"); if (attempt + 1 < services.size()) next("quiet"); } }, 6000); }
    private boolean ready;

    private void next(String why) {
        if (attempt + 1 < services.size()) { attempt++; listen(); }
        else { session++; release(); note("gave up: " + why); send("error", why, 0, null); }
    }

    /** The words were understood: this service works on this phone, so it is used first from now on. */
    private boolean heardBefore;
    private void worked() { heardBefore = true; prefs().edit().putString("best", name()).apply(); note("worked"); }

    /** What happened during the last try, and what this phone offers: for the "voice check" in Settings. */
    @PluginMethod
    public void report(PluginCall call) {
        JSObject o = new JSObject(); PackageManager pm = getContext().getPackageManager(); if (services.isEmpty()) findServices();
        JSArray a = new JSArray(); for (ComponentName c : services) a.put(c == null ? "default" : c.flattenToShortString()); o.put("services", a);
        o.put("default", Settings.Secure.getString(getContext().getContentResolver(), "voice_recognition_service"));
        o.put("available", SpeechRecognizer.isRecognitionAvailable(getContext())); o.put("best", prefs().getString("best", ""));
        o.put("mic", ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED);
        try { o.put("google", pm.getPackageInfo(PREFERRED[0], 0).versionName); o.put("googleMic", pm.checkPermission(Manifest.permission.RECORD_AUDIO, PREFERRED[0]) == PackageManager.PERMISSION_GRANTED); } catch (Exception e) { o.put("google", "none"); }
        o.put("window", intent().resolveActivity(pm) != null); o.put("lang", lang); o.put("log", log.toString()); o.put("android", Build.VERSION.SDK_INT); o.put("phone", Build.MANUFACTURER + " " + Build.MODEL);
        call.resolve(o);
    }

    /** Settings page of the Google app, where its microphone permission lives. */
    @PluginMethod
    public void googleSettings(PluginCall call) {
        try { getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", PREFERRED[0], null))); } catch (Exception ignored) { }
        call.resolve();
    }

    @PluginMethod
    public void forget(PluginCall call) { prefs().edit().clear().apply(); heardBefore = false; call.resolve(); }

    private void send(String type, String text, float level, List<String> all) {
        JSObject o = new JSObject(); o.put("type", type); o.put("text", text == null ? "" : text); o.put("level", level);
        if (all != null) o.put("all", new JSArray(all));
        notifyListeners("voice", o);
    }

    private class Listener implements RecognitionListener {
        private final int me;
        Listener(int me) { this.me = me; }
        private boolean old() { return me != session; }
        @Override public void onReadyForSpeech(Bundle b) { if (old()) return; ready = true; note("ready"); send("ready", name(), 0, null); deafCheck(me); }
        @Override public void onBeginningOfSpeech() { if (old()) return; ready = true; heard = true; note("speech begins"); send("begin", "", 0, null); }
        @Override public void onRmsChanged(float v) { if (old()) return; low = Math.min(low, v); high = Math.max(high, v); if (high - low > 2.5f) sound = true; send("level", "", v, null); }
        @Override public void onBufferReceived(byte[] b) { }
        @Override public void onEndOfSpeech() { if (old()) return; note("speech ends"); send("end", "", 0, null); }
        @Override public void onEvent(int t, Bundle b) { }
        @Override public void onPartialResults(Bundle b) {
            if (old()) return; ArrayList<String> m = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            if (m != null && !m.isEmpty() && m.get(0).trim().length() > 0) { heard = true; send("partial", m.get(0), 0, null); }
        }
        @Override public void onResults(Bundle b) {
            if (old()) return; ArrayList<String> m = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            boolean ok = m != null && !m.isEmpty() && m.get(0).trim().length() > 0; if (ok) worked(); else note("empty result");
            if (!ok && !sound) { next("quiet"); return; }
            session++; release();
            if (ok) send("final", m.get(0), 0, m); else send("error", "quiet", 0, null);
        }
        @Override public void onError(int e) {
            if (old()) return; ready = true; note("error " + e + " heard " + heard + " sound " + sound);
            if (e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                if (!heard && !sound && attempt + 1 < services.size()) { next("quiet"); return; }   // a deaf service: ask the next one
                if (!heard && quietTries++ < 1) { listen(); return; }   // nothing said yet: keep listening a little longer
                session++; release(); send("error", "quiet", 0, null); return;
            }
            next(e == SpeechRecognizer.ERROR_NETWORK || e == SpeechRecognizer.ERROR_NETWORK_TIMEOUT ? "net" : e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "gperm" : "service");
        }
    }

    @Override protected void handleOnPause() { super.handleOnPause(); main.post(() -> { if (rec != null) { session++; release(); send("error", "quiet", 0, null); } }); }
    @Override protected void handleOnDestroy() { main.post(this::release); super.handleOnDestroy(); }
}
