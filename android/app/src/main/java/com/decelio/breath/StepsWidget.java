package com.decelio.breath;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

import java.text.NumberFormat;

/** Home-screen widget: today's steps, progress to the goal and CO2 saved. Texts come from the app's language. */
public class StepsWidget extends AppWidgetProvider {
    static final String PREFS = "breath_widget";
    private static long lastUpdate = 0;

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) { update(ctx, true); }

    /** Refresh all widgets; throttled to once a minute unless forced. */
    public static void update(Context ctx, boolean force) {
        long now = System.currentTimeMillis();
        if (!force && now - lastUpdate < 60_000) return;
        lastUpdate = now;
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, StepsWidget.class));
        if (ids == null || ids.length == 0) return;
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        int goal = Math.max(1000, sp.getInt("goal", 6000));
        int hc = sp.getString("hcDay", "").equals(StepLog.dayKey(now, java.util.TimeZone.getDefault())) ? sp.getInt("hcToday", 0) : 0;
        int steps = Math.max(StepStore.load(ctx).today(now), hc);
        NumberFormat nf = NumberFormat.getIntegerInstance();
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_steps);
        v.setTextViewText(R.id.w_title, sp.getString("title", "Steps for the Earth"));
        v.setTextViewText(R.id.w_steps, nf.format(steps));
        v.setProgressBar(R.id.w_bar, 1000, Math.min(1000, steps * 1000 / goal), false);
        int grams = Math.round(steps * 0.00075f * 0.17f * 1000f);
        v.setTextViewText(R.id.w_sub, sp.getString("sub", "of {goal} · ≈ {g} g CO₂").replace("{goal}", nf.format(goal)).replace("{g}", nf.format(grams)));
        Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        if (open != null) v.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(ctx, 9, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        mgr.updateAppWidget(ids, v);
    }
}
