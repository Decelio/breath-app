package com.decelio.breath;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import java.util.concurrent.TimeUnit;

/** adb shell am broadcast -n com.decelio.breath/.StepTestReceiver --ei steps 45 : the step worker runs 20 seconds later and finds so many steps in 25 seconds. */
public class StepTestReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        StepStart.test = i.getIntExtra("steps", 0);
        WorkManager.getInstance(c).enqueue(new OneTimeWorkRequest.Builder(StepWorker.class).setInitialDelay(20, TimeUnit.SECONDS).build());
    }
}
