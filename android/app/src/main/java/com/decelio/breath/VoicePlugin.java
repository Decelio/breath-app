package com.decelio.breath;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognitionService;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import androidx.activity.result.ActivityResult;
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
    private boolean heard;
    private String lang = "en-GB";

    @PluginMethod
    public void start(PluginCall call) {
        lang = call.getString("lang", "en-GB");
        main.post(() -> {
            findServices(); attempt = 0; quietTries = 0;
            if (services.isEmpty() && !SpeechRecognizer.isRecognitionAvailable(getContext())) { popup(call); return; }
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
        try { startActivityForResult(call, intent(), "popupDone"); } catch (Exception e) { send("error", "none", 0, null); call.reject("none"); }
    }

    @ActivityCallback
    private void popupDone(PluginCall call, ActivityResult r) {
        ArrayList<String> m = r.getResultCode() == Activity.RESULT_OK && r.getData() != null ? r.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS) : null;
        if (m != null && !m.isEmpty()) send("final", m.get(0), 0, m); else send("error", "quiet", 0, null);
        if (call != null) call.resolve();
    }

    private void findServices() {
        services.clear();
        PackageManager pm = getContext().getPackageManager();
        List<ResolveInfo> found = pm.queryIntentServices(new Intent(RecognitionService.SERVICE_INTERFACE), 0);
        for (String p : PREFERRED) for (ResolveInfo i : found)
            if (i.serviceInfo != null && p.equals(i.serviceInfo.packageName)) services.add(new ComponentName(p, i.serviceInfo.name));
        services.add(null);   // null = whatever the phone uses by default
    }

    private Intent intent() {
        return new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang).putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang)
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5).putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
    }

    private void release() { if (rec != null) { try { rec.cancel(); rec.destroy(); } catch (Exception ignored) { } rec = null; } }

    private void listen() {
        release(); heard = false; final int me = ++session;
        try {
            ComponentName c = services.get(attempt);
            rec = c == null ? SpeechRecognizer.createSpeechRecognizer(getContext()) : SpeechRecognizer.createSpeechRecognizer(getContext(), c);
            rec.setRecognitionListener(new Listener(me));
            rec.startListening(intent());
        } catch (Exception e) { next("service"); return; }
        // a service that never says "ready" is broken: go on to the next one
        main.postDelayed(() -> { if (me == session && !ready) next("service"); }, 3500);
        ready = false;
    }

    private boolean ready;

    private void next(String why) {
        if (attempt + 1 < services.size()) { attempt++; listen(); }
        else { session++; release(); send("error", why, 0, null); }
    }

    private void send(String type, String text, float level, List<String> all) {
        JSObject o = new JSObject(); o.put("type", type); o.put("text", text == null ? "" : text); o.put("level", level);
        if (all != null) o.put("all", new JSArray(all));
        notifyListeners("voice", o);
    }

    private class Listener implements RecognitionListener {
        private final int me;
        Listener(int me) { this.me = me; }
        private boolean old() { return me != session; }
        @Override public void onReadyForSpeech(Bundle b) { if (old()) return; ready = true; send("ready", "", 0, null); }
        @Override public void onBeginningOfSpeech() { if (old()) return; ready = true; heard = true; send("begin", "", 0, null); }
        @Override public void onRmsChanged(float v) { if (!old()) send("level", "", v, null); }
        @Override public void onBufferReceived(byte[] b) { }
        @Override public void onEndOfSpeech() { if (!old()) send("end", "", 0, null); }
        @Override public void onEvent(int t, Bundle b) { }
        @Override public void onPartialResults(Bundle b) {
            if (old()) return; ArrayList<String> m = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            if (m != null && !m.isEmpty() && m.get(0).trim().length() > 0) { heard = true; send("partial", m.get(0), 0, null); }
        }
        @Override public void onResults(Bundle b) {
            if (old()) return; ArrayList<String> m = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            session++; release();
            if (m != null && !m.isEmpty() && m.get(0).trim().length() > 0) send("final", m.get(0), 0, m); else send("error", "quiet", 0, null);
        }
        @Override public void onError(int e) {
            if (old()) return; ready = true;
            if (e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                if (!heard && quietTries++ < 1) { listen(); return; }   // nothing said yet: keep listening a little longer
                session++; release(); send("error", "quiet", 0, null); return;
            }
            next(e == SpeechRecognizer.ERROR_NETWORK || e == SpeechRecognizer.ERROR_NETWORK_TIMEOUT ? "net" : e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "perm" : "service");
        }
    }

    @Override protected void handleOnPause() { super.handleOnPause(); main.post(() -> { if (rec != null) { session++; release(); send("error", "quiet", 0, null); } }); }
    @Override protected void handleOnDestroy() { main.post(this::release); super.handleOnDestroy(); }
}
