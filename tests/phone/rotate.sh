#!/bin/bash
# In an emulator: 1. the new version over the last release, same signature; 2. the version with the private signature over the last release and over 1.; 3. a false one with only the public key must be refused.
# rotate.sh <old version> ; needs plain.apk (new version, public key), private.apk (the same, handed over), later.apk (a higher number, handed over), false.apk (a higher number, only the public key)
set -u; P=com.decelio.breath; bad=0; say() { echo "$1" | tee -a rotate.txt; }; adb root >/dev/null; sleep 3; adb wait-for-device; sleep 25
curl -sSL -o old.apk "https://github.com/$GITHUB_REPOSITORY/releases/download/v$1/Breath-$1.apk"
put() { adb push "$1" /data/local/tmp/x.apk >/dev/null; adb shell pm install -i com.android.packageinstaller /data/local/tmp/x.apk 2>&1 | tail -1; }
kept() { [ "$(adb shell cat /data/data/$P/files/mark.txt 2>/dev/null | tr -d '\r')" = keep ]; }
fresh() { adb uninstall $P >/dev/null 2>&1; adb install old.apk >/dev/null 2>&1; adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 12; for i in 1 2 3 4 5; do adb shell "echo keep > /data/data/$P/files/mark.txt"; kept && break; sleep 5; done; kept && say "     the old version has its mark" || say "     the mark could not be written: the next result says nothing"; adb shell am force-stop $P; }
want() { local r; r=$(put "$2"); if [[ "$r" == Success* ]] && kept; then say "OK   $1"; else say "FAIL $1: $r"; adb shell ls -la /data/data/$P/files 2>&1 | head -8 | tee -a rotate.txt; adb shell dumpsys package $P | grep -E "firstInstall|lastUpdate|versionName" | tee -a rotate.txt; bad=1; fi; }
fresh; want "$1 -> new, same signature" plain.apk; want "new -> private signature" private.apk; want "private -> the next private one" later.apk
fresh; want "$1 -> private signature at once" private.apk
adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 10; adb shell pidof $P >/dev/null && say "OK   it runs" || { say "FAIL it does not run"; bad=1; }
r=$(put false.apk); if [[ "$r" == Success* ]]; then say "FAIL an APK with only the public key was accepted"; bad=1; else say "OK   an APK with only the public key is refused: $r"; fi
adb shell dumpsys package $P | grep -m1 -i "flags=\[" | tee -a rotate.txt | grep -q DEBUGGABLE && { say "FAIL debuggable"; bad=1; } || say "OK   not debuggable"
exit $bad
