#!/bin/bash
# Does the new version install over the older ones, with the data still there? Run in an emulator: update.sh <new.apk> <old version> ...
# Also with a second user on the phone (Dual apps). Ends with an error if one update is refused.
set -u; NEW=$1; shift; bad=0; P=com.decelio.breath; adb root >/dev/null; sleep 3; adb wait-for-device; sleep 25
say() { echo "$1" | tee -a update.txt; }
for V in "$@"; do
  curl -sSL -o old.apk "https://github.com/$GITHUB_REPOSITORY/releases/download/v$V/Breath-$V.apk"; adb uninstall $P >/dev/null 2>&1
  r=$(adb install old.apk 2>&1 | tail -1); say "$V installed: $r"
  adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 12; adb shell "echo keep > /data/data/$P/files/mark.txt"; adb shell am force-stop $P
  if [ "${DUAL:-}" = 1 ]; then U=$(adb shell pm create-user --profileOf 0 --managed dual 2>/dev/null | grep -o '[0-9]*' | tail -1); adb shell am start-user "$U" >/dev/null; say "second user $U: $(adb shell pm install-existing --user "$U" $P 2>&1 | tail -1)"; fi
  adb push "$NEW" /data/local/tmp/new.apk >/dev/null   # the way the phone does it: the package installer, no -r tricks from the computer
  r=$(adb shell pm install -i com.android.packageinstaller /data/local/tmp/new.apk 2>&1 | tail -1); n=$(adb shell dumpsys package $P | grep -m1 versionName | tr -d ' \r'); k=$(adb shell cat /data/data/$P/files/mark.txt 2>/dev/null | tr -d '\r')
  if [[ "$r" == Success* && "$k" == keep ]]; then say "OK   over $V -> $n, data kept"; else say "FAIL over $V: $r ($n, data: $k)"; bad=1; fi
  adb logcat -c; adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 20
  # The emulator sometimes closes the app because a Google service it asked for fonts has died (1.0.42 was held up by it). Only that very case, without a crash of ours, gets one more try.
  if ! adb shell pidof $P >/dev/null && ! adb logcat -d | grep -q "Process: $P" && adb logcat -d | grep -q "Killing.*$P.*depends on provider com.google"; then say "closed by a dying Google service, once more"; adb logcat -c; adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 25; fi
  if adb shell pidof $P >/dev/null && ! adb logcat -d | grep -q "Process: $P"; then say "OK   it starts after the update"; else say "FAIL it does not start after the update"; adb logcat -d | grep -E "AndroidRuntime|Killing" | tail -30; bad=1; fi
  [ -n "${U:-}" ] && adb shell pm remove-user "$U" >/dev/null 2>&1; U=
done
exit $bad
