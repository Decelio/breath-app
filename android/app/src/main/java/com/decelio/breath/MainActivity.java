package com.decelio.breath;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(StepCounterPlugin.class);
        registerPlugin(AutoDetectPlugin.class);
        registerPlugin(MotionPlugin.class);
        registerPlugin(CalendarPlugin.class);
        registerPlugin(SystemPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
