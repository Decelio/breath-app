# Builds for the iPhone simulator, walks through Breath in Persian and English (ios-tour.js, with the invented server of ios-server.js), then records a walk with the screen elsewhere and Breath closed.
# DEV=notch (the newest iPhone) or DEV=button (the small one with a home button). Pictures and log.txt in /tmp/shots; "ALL GOOD" at the end of the log is what you want. The simulator has no step sensor.
set -eo pipefail; mkdir -p /tmp/shots; HERE=$(cd "$(dirname "$0")" && pwd); cd ios/App; LOG=/tmp/shots/log.txt; : > $LOG
xcodebuild -workspace App.xcworkspace -scheme App -configuration Debug -sdk iphonesimulator -derivedDataPath /tmp/sim CODE_SIGNING_ALLOWED=NO build > /tmp/build.txt 2>&1 || { grep -E "error:|BUILD" /tmp/build.txt | sort -u | head -40 | tee -a $LOG; exit 1; }
tail -2 /tmp/build.txt; grep "BreathPlugins.swift.*warning" /tmp/build.txt | sort -u | head -5 | tee -a $LOG || true
ID=$(xcrun simctl list devices available -j | DEV=${DEV:-notch} python3 -c "
import json,os,re,sys; d=json.load(sys.stdin)['devices']; L=[(k,x) for k in sorted(d, key=lambda k:[int(n) for n in re.findall(r'\d+',k)]) if 'iOS' in k for x in d[k] if x['name'].startswith('iPhone')]
small=[x for k,x in L if 'SE' in x['name']]; big=[x for k,x in L if re.fullmatch(r'iPhone \d+( Pro)?',x['name'])]; print(((small if os.environ['DEV']=='button' else big) or [x for k,x in L])[-1]['udid'])")
xcrun simctl list devices | grep $ID | tee -a $LOG
if [ "$DEV" = button ] && ! xcrun simctl list devices | grep $ID | grep -q SE; then TYPE=$(xcrun simctl list devicetypes | grep "iPhone SE (3rd" | grep -oE 'com[^)]+'); RT=$(xcrun simctl list runtimes | grep iOS | tail -1 | grep -oE 'com\.apple[^ ]+'); NEW=$(xcrun simctl create small "$TYPE" "$RT") && ID=$NEW; echo "made iPhone SE $ID" | tee -a $LOG; fi
xcrun simctl boot $ID; xcrun simctl bootstatus $ID -b >/dev/null; B=com.decelio.breath; APP=/tmp/sim/Build/Products/Debug-iphonesimulator/App.app
shot() { xcrun simctl io $ID screenshot --type jpeg /tmp/shots/$1.jpg >/dev/null 2>&1 || echo "no picture $1" >> $LOG; }
run() { xcrun simctl terminate $ID $B 2>/dev/null || true; SIMCTL_CHILD_BREATH_BOOT="$(cat $HERE/ios-server.js)" SIMCTL_CHILD_BREATH_TEST="$1" xcrun simctl launch $ID $B >/dev/null; }
fresh() { xcrun simctl uninstall $ID $B 2>/dev/null || true; xcrun simctl install $ID $APP; xcrun simctl privacy $ID grant location $B; for p in motion photos-add photos microphone; do xcrun simctl privacy $ID grant $p $B 2>/dev/null || true; done; }
cache() { echo "$(xcrun simctl get_app_container $ID $B data)/Library/Caches"; }
say() { echo "$1" | tee -a $LOG; }
xcrun simctl location $ID set 45.0623,7.6942
run_tour() { fresh; run "$(sed "s/LANG_/$1/" $HERE/ios-tour.js)"; local C=$(cache) was="" ask="" t0=$SECONDS
  while [ $((SECONDS - t0)) -lt 1500 ]; do ask=$(cat "$C/tour-ask.txt" 2>/dev/null || true); [ "$ask" = END ] && break; if [ -n "$ask" ] && [ "$ask" != "$was" ]; then sleep 0.3; shot "$ask"; was="$ask"; echo "$ask" > "$C/tour-go.txt"; fi; sleep 0.3; done
  [ "$ask" = END ] || { say "FAIL $1 the walk through the app did not end (last picture: $was)"; shot "$1-98-stuck"; }; cat "$C/tour-log.txt" >> $LOG 2>/dev/null || say "FAIL $1 no log at all"; echo >> $LOG; }
run_tour fa; run_tour en
# a recorded walk: other app in front, Breath closed and opened again
J() { run "(async () => { const FS = Capacitor.Plugins.Filesystem, put = (x) => FS.writeFile({ path: 'walk.txt', data: String(x), directory: 'CACHE', encoding: 'utf8' }); Capacitor.Plugins.LocalNotifications.requestPermissions = async () => ({ display: 'granted' }); try { $1 } catch (e) { put('STOPPED ' + (e.message || e)); } })(); 1"; }
J "BreathDebug.openTrack('walk'); setTimeout(() => BreathDebug.trkStart(), 5000);"; sleep 30
xcrun simctl location $ID start --speed=1.6 --interval=1 45.0623,7.6942 45.0640,7.6925 45.0655,7.6905 45.0670,7.6885; sleep 45; shot 80-walk
xcrun simctl launch $ID com.apple.mobilesafari >/dev/null; sleep 40; shot 81-other-app
xcrun simctl launch $ID $B >/dev/null; sleep 8; shot 82-back; rm -f "$(cache)/walk.txt"
J "setTimeout(() => { const T = BreathDebug.S.trk || {}, P = T.pts || [], G = P.slice(1).map((p, i) => (p.t || 0) - (P[i].t || 0)), o = { metres: Math.round(T.m), points: P.length, state: T.state, gps: T.gps, longestPauseSec: Math.round(Math.max(0, ...G) / 1000), sec: Math.round((Date.now() - T.start) / 1000) }; put((o.points > 8 && o.metres > 60 && o.state === 'run' && o.longestPauseSec < 45 ? 'OK   ' : 'FAIL ') + 'the walk goes on after another app and after closing Breath  -> ' + JSON.stringify(o)); }, 15000);"; sleep 35; shot 83-after-close; say "$(cat "$(cache)/walk.txt" 2>/dev/null || echo 'FAIL no answer after closing Breath')"
rm -f "$(cache)/walk.txt"; J "await new Promise((r) => setTimeout(r, 6000)); const n = BreathDebug.D.acts.length; await BreathDebug.trkFinish(); await new Promise((r) => setTimeout(r, 2500)); const a = BreathDebug.D.acts[BreathDebug.D.acts.length - 1]; put((BreathDebug.D.acts.length === n + 1 && a.pts.length > 1 && a.km > .12 ? 'OK   ' : 'FAIL ') + 'the walk is saved with its map  -> ' + JSON.stringify({ km: a.km, points: a.pts.length, secs: Math.round(a.secs) }));"; sleep 25; shot 84-saved; say "$(cat "$(cache)/walk.txt" 2>/dev/null || echo 'FAIL no answer after the end of the walk')"
CR=$(ls ~/Library/Logs/DiagnosticReports/ 2>/dev/null | grep -E '^App' || true); if [ -n "$CR" ]; then say "FAIL Breath crashed: $CR"; for f in $CR; do head -c 6000 ~/Library/Logs/DiagnosticReports/$f > /tmp/shots/crash-$f.txt; done; fi
grep -qE '^(FAIL|STOPPED)' $LOG && say "SOMETHING IS WRONG" || say "ALL GOOD"; tail -70 $LOG | cut -c1-500
