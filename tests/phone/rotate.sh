#!/bin/bash
# In an emulator: 1. the new version over the last release, same signature; 2. the version with the private signature over the last release and over 1.; 3. a false one with only the public key must be refused.
# rotate.sh <old version> ; needs plain.apk (new version, public key), private.apk (the same, handed over), later.apk (a higher number, handed over), false.apk (a higher number, only the public key)
set -u; P=com.decelio.breath; bad=0; say() { echo "$1" | tee -a rotate.txt; }; adb root >/dev/null; sleep 3; adb wait-for-device; sleep 25
curl -sSL -o old.apk "https://github.com/$GITHUB_REPOSITORY/releases/download/v$1/Breath-$1.apk"
put() { adb push "$1" /data/local/tmp/x.apk >/dev/null; adb shell pm install -i com.android.packageinstaller /data/local/tmp/x.apk 2>&1 | tail -1; }
kept() { [ "$(adb shell cat /data/data/$P/files/mark.txt 2>/dev/null | tr -d '\r')" = keep ]; }
fresh() { adb uninstall $P >/dev/null 2>&1; sleep 5; say "     old version: $(adb install old.apk 2>&1 | tail -1)"; adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 12; for i in 1 2 3 4 5; do adb shell "echo keep > /data/data/$P/files/mark.txt"; kept && break; sleep 5; done; kept && say "     the old version has its mark" || say "     the mark could not be written: the next result says nothing"; adb shell am force-stop $P; }
want() { local r; r=$(put "$2"); if [[ "$r" == Success* ]] && kept; then say "OK   $1"; else say "FAIL $1: $r"; adb shell ls -la /data/data/$P/files 2>&1 | head -8 | tee -a rotate.txt; adb shell dumpsys package $P | grep -E "firstInstall|lastUpdate|versionName" | tee -a rotate.txt; bad=1; fi; }
runs() { adb logcat -c; adb shell am start -W -n $P/.MainActivity >/dev/null; for i in 1 2 3 4 5 6; do sleep 5; adb shell pidof $P >/dev/null && [ $i -ge 3 ] && break; done; adb exec-out screencap -p > "run-$((++shots)).png"
  if adb shell pidof $P >/dev/null && ! adb logcat -d | grep -q "FATAL EXCEPTION.*\|Process: $P"; then say "OK   it runs $1"; else say "FAIL it does not run $1"; adb logcat -d | grep -E "AndroidRuntime|FATAL|ActivityManager.*breath|lowmemory|am_kill|Killing" | tail -30 | tee -a rotate.txt; bad=1; fi; }; shots=0
if [ "${2:-}" != real ]; then fresh; want "$1 -> new, same signature" plain.apk; runs "after the update"; want "new -> private signature" private.apk; want "private -> the next private one" later.apk; fi   # "real" = only the way of the real key: the last release, then the private signature
fresh; want "$1 -> private signature at once" private.apk
runs "with the private signature"
r=$(put false.apk); if [[ "$r" == Success* ]]; then say "FAIL an APK with only the public key was accepted"; bad=1; else say "OK   an APK with only the public key is refused: $r"; fi
adb shell dumpsys package $P | grep -m1 -i "flags=\[" | tee -a rotate.txt | grep -q DEBUGGABLE && { say "FAIL debuggable"; bad=1; } || say "OK   not debuggable"
exit $bad
