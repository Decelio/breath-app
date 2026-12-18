package com.decelio.breath;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.provider.CalendarContract;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Opens the phone's calendar app with a new event filled in (the person saves it there; no calendar permission needed). */
@CapacitorPlugin(name = "BreathCalendar")
public class CalendarPlugin extends Plugin {
    @PluginMethod
    public void add(PluginCall call) {
        Long begin = call.getLong("begin"), end = call.getLong("end");
        if (begin == null) { call.reject("begin missing"); return; }
        Intent i = new Intent(Intent.ACTION_INSERT)
            .setData(CalendarContract.Events.CONTENT_URI)
            .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, (long) begin)
            .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, end != null ? (long) end : begin + 60 * 60 * 1000L)
            .putExtra(CalendarContract.Events.TITLE, call.getString("title", "Breath"))
            .putExtra(CalendarContract.Events.DESCRIPTION, call.getString("description", ""))
            .putExtra(CalendarContract.Events.EVENT_LOCATION, call.getString("location", ""))
            .putExtra(CalendarContract.Events.ALL_DAY, call.getBoolean("allDay", false));
        try { getActivity().startActivity(i); call.resolve(); }
        catch (ActivityNotFoundException e) { call.reject("no_calendar"); }
    }
}
