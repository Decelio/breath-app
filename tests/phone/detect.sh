#!/bin/bash
# Is Android still asked to notice walks and rides after an update? (1.0.46: on 27 December a ride was not noticed after 1.0.45 was installed.) detect.sh <new.apk> <old version>
set -u; NEW=$1; V=$2; P=com.decelio.breath; adb root >/dev/null; sleep 3; adb wait-for-device; sleep 25
say() { echo "$(date -u +%H:%M:%S) $1" | tee -a detect.txt; }
asked() { adb shell "dumpsys activity service com.google.android.gms" > d.txt 2>/dev/null; n=$(sed -n '/ActivityTransitionListeners Stats Start/,/ActivityTransitionListeners Stats End/p' d.txt | grep -c "$P"); say "$1: asked for in Google's service: $n, our intent exists: $(adb shell dumpsys activity intents | grep -c "TRANSITIONS")"; sed -n '/ActivityTransitionListeners Stats Start/,/ActivityTransitionListeners Stats End/p' d.txt | head -8 | cut -c1-240; }
curl -sSL -o old.apk "https://github.com/$GITHUB_REPOSITORY/releases/download/v$V/Breath-$V.apk"; say "old: $(adb install -g old.apk 2>&1 | tail -1)"
adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 15; adb shell am force-stop $P
adb shell "mkdir -p /data/data/$P/shared_prefs; echo '<?xml version=\"1.0\" encoding=\"utf-8\" standalone=\"yes\" ?><map><boolean name=\"enabled\" value=\"true\" /></map>' > /data/data/$P/shared_prefs/breath_auto.xml; chown \$(stat -c %u:%g /data/data/$P) /data/data/$P/shared_prefs/breath_auto.xml; restorecon /data/data/$P/shared_prefs/breath_auto.xml"
# like on a real phone: Breath was open, then the home button, then the update (no force-stop, that would keep Android from telling us about it)
adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 12; adb shell input keyevent 3; sleep 3
asked "before"; adb push "$NEW" /data/local/tmp/new.apk >/dev/null
adb logcat -c; say "update: $(adb shell pm install -i com.android.packageinstaller /data/local/tmp/new.apk 2>&1 | tail -1)"
for w in 3 7 20 40 110; do sleep $w; asked "+$w s"; done
say "a second update of the same version"; adb shell pm install -r -i com.android.packageinstaller /data/local/tmp/new.apk | tail -1; adb shell am start -n $P/.MainActivity >/dev/null; for w in 3 10 40; do sleep $w; asked "opened at once, +$w s"; done
adb logcat -d | grep -iE "BootReceiver|breath.*(replaced|receiver)|FATAL|TransitionManager" | head -20 | cut -c1-240
adb shell cat /data/data/$P/shared_prefs/breath_auto.xml | cut -c1-900
