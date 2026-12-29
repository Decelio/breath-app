package com.decelio.breath;

import android.annotation.SuppressLint;
import android.content.Context;

import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.fitness.FitnessLocal;
import com.google.android.gms.fitness.LocalRecordingClient;
import com.google.android.gms.fitness.data.LocalBucket;
import com.google.android.gms.fitness.data.LocalDataPoint;
import com.google.android.gms.fitness.data.LocalDataSet;
import com.google.android.gms.fitness.data.LocalDataType;
import com.google.android.gms.fitness.data.LocalField;
import com.google.android.gms.fitness.request.LocalDataReadRequest;
import com.google.android.gms.tasks.Tasks;

import org.json.JSONArray;

import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * Steps minute by minute (1.0.52). On 29 December two walks of more than a kilometre were in the steps of the day but not in History, because Android had not
 * told Breath "a walk begins". The phone's own step recorder (no account, stays on the phone) says when the steps were taken; 08-detect.js makes walks of them.
 */
final class StepMinutes {
    private StepMinutes() { }

    static boolean available(Context c) {
        try { return GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(c, LocalRecordingClient.LOCAL_RECORDING_CLIENT_MIN_VERSION_CODE) == ConnectionResult.SUCCESS; } catch (Throwable e) { return false; }
    }

    /** Asking again does no harm, so it is done whenever the step worker runs: an update or a restart may have ended it. */
    @SuppressLint("MissingPermission")   // without ACTIVITY_RECOGNITION the task fails, and that is written down
    static void subscribe(Context c) {
        try {
            if (!available(c)) { note(c, "not available"); return; }
            FitnessLocal.getLocalRecordingClient(c).subscribe(LocalDataType.TYPE_STEP_COUNT_DELTA).addOnCompleteListener(r -> note(c, r.isSuccessful() ? "ok" : String.valueOf(r.getException())));
        } catch (Throwable e) { note(c, String.valueOf(e)); }
    }

    private static void note(Context c, String s) { AutoDetectPlugin.prefs(c).edit().putString("minutes", s).apply(); }
    static String state(Context c) { return AutoDetectPlugin.prefs(c).getString("minutes", "-"); }

    /** [[from, to, steps], ...] for every minute with steps. Blocks, never on the main thread. */
    @SuppressLint("MissingPermission")
    static JSONArray read(Context c, long from, long to) {
        JSONArray out = new JSONArray();
        try {
            if (to - from < 60000L || !available(c)) return out;
            LocalDataReadRequest q = new LocalDataReadRequest.Builder().aggregate(LocalDataType.TYPE_STEP_COUNT_DELTA).bucketByTime(1, TimeUnit.MINUTES).setTimeRange(from, to, TimeUnit.MILLISECONDS).build();
            List<LocalBucket> all = Tasks.await(FitnessLocal.getLocalRecordingClient(c).readData(q), 10, TimeUnit.SECONDS).getBuckets();
            for (LocalBucket b : all) {
                int n = 0;
                for (LocalDataSet s : b.getDataSets()) for (LocalDataPoint p : s.getDataPoints()) n += p.getValue(LocalField.FIELD_STEPS).asInt();
                if (n > 0) out.put(new JSONArray().put(b.getStartTime(TimeUnit.MILLISECONDS)).put(b.getEndTime(TimeUnit.MILLISECONDS)).put(n));
            }
        } catch (Throwable e) { note(c, "read: " + e); }
        return out;
    }
}
