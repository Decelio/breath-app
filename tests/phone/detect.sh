#!/bin/bash
# Is Android still asked to notice walks and rides after an update? (1.0.46: on 27 December a ride was not noticed after 1.0.45 was installed.) detect.sh <new.apk> <old version>
set -u; NEW=$1; V=$2; P=com.decelio.breath; adb root >/dev/null; sleep 3; adb wait-for-device; sleep 25
say() { echo "$(date -u +%H:%M:%S) $1" | tee -a detect.txt; }
asked() { adb shell "dumpsys activity service com.google.android.gms 2>/dev/null; dumpsys activity services com.google.android.gms 2>/dev/null" > d.txt; say "$1: lines about us in Google's service: $(grep -c "$P" d.txt), transitions: $(grep -ci "transition" d.txt), intents: $(adb shell dumpsys activity intents | grep -c "$P.TRANSITIONS")"; grep -i "$P" d.txt | grep -iv "ServiceRecord\|ProcessRecord\|intent={" | sort | uniq -c | sort -rn | head -${2:-12} | cut -c1-260; }
curl -sSL -o old.apk "https://github.com/$GITHUB_REPOSITORY/releases/download/v$V/Breath-$V.apk"; say "old: $(adb install -g old.apk 2>&1 | tail -1)"
adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 15; adb shell am force-stop $P
adb shell "mkdir -p /data/data/$P/shared_prefs; echo '<?xml version=\"1.0\" encoding=\"utf-8\" standalone=\"yes\" ?><map><boolean name=\"enabled\" value=\"true\" /></map>' > /data/data/$P/shared_prefs/breath_auto.xml; chown \$(stat -c %u:%g /data/data/$P) /data/data/$P/shared_prefs/breath_auto.xml; restorecon /data/data/$P/shared_prefs/breath_auto.xml"
asked "before"; adb push "$NEW" /data/local/tmp/new.apk >/dev/null
adb logcat -c; say "update: $(adb shell pm install -i com.android.packageinstaller /data/local/tmp/new.apk 2>&1 | tail -1)"
sleep 6; asked "6 s after"; sleep 40; asked "46 s after"; sleep 120; asked "3 minutes after" 30
say "log:"; adb logcat -d | grep -iE "transition|ActivityRecog|MY_PACKAGE_REPLACED|BootReceiver" | grep -iE "decelio|recog" | head -30 | cut -c1-240
cp d.txt gms-dump.txt; grep -n -i "transition" d.txt | head -40 | cut -c1-240
adb shell cat /data/data/$P/shared_prefs/breath_auto.xml | cut -c1-900
