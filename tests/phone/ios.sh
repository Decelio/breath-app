# Builds for the iPhone simulator, starts Breath and takes pictures (/tmp/shots). The simulator has no step sensor.
set -eo pipefail; mkdir -p /tmp/shots; cd ios/App
xcodebuild -workspace App.xcworkspace -scheme App -configuration Debug -sdk iphonesimulator -derivedDataPath /tmp/sim CODE_SIGNING_ALLOWED=NO build > /tmp/shots/build.txt 2>&1 || { grep -E "error:|BUILD" /tmp/shots/build.txt | sort -u | head -40; exit 1; }
tail -2 /tmp/shots/build.txt; grep "BreathPlugins.swift.*warning" /tmp/shots/build.txt | sort -u | head || true; rm /tmp/shots/build.txt
ID=$(xcrun simctl list devices available -j | python3 -c "import json,sys; d=json.load(sys.stdin)['devices']; print([x['udid'] for k in sorted(d) if 'iOS' in k for x in d[k] if x['name'].startswith('iPhone')][-1])")
xcrun simctl boot $ID; xcrun simctl bootstatus $ID -b >/dev/null; B=com.decelio.breath
xcrun simctl install $ID /tmp/sim/Build/Products/Debug-iphonesimulator/App.app
xcrun simctl privacy $ID grant location $B; xcrun simctl privacy $ID grant motion $B || true; xcrun simctl location $ID set 45.0623,7.6942
P=$(xcrun simctl spawn $ID log stream --predicate 'eventMessage CONTAINS "BREATHTEST" OR eventMessage CONTAINS "[error]"' > /tmp/shots/log.txt 2>&1 & echo $!)
shot() { xcrun simctl io $ID screenshot --type jpeg /tmp/shots/$1.jpg >/dev/null 2>&1; }
run() { xcrun simctl terminate $ID $B 2>/dev/null || true; SIMCTL_CHILD_BREATH_TEST="$1" xcrun simctl launch $ID $B >/dev/null; }
run ""; sleep 45; shot 01-first
run "(() => { const { D, go } = BreathDebug; D.lang = 'fa'; D.profile.name = 'هادی'; D.profile.onboarded = true; D.settings.lang = 'fa'; localStorage.setItem('breath.v1', JSON.stringify(D)); go('home'); setTimeout(() => console.error('BREATHTEST sapling ' + JSON.stringify(NafiLive.info())), 30000); return 'home ' + Object.keys(Capacitor.Plugins).join() })()"; sleep 45; shot 02-home; sleep 3; shot 02b-home
run "(() => { BreathDebug.openTrack('walk'); setTimeout(() => BreathDebug.trkStart(), 5000); return 'track' })()"; sleep 45
xcrun simctl location $ID start --speed=1.6 --interval=1 45.0623,7.6942 45.0640,7.6925 45.0655,7.6905 45.0670,7.6885; sleep 50; shot 03-walk
xcrun simctl launch $ID com.apple.mobilesafari >/dev/null; sleep 40; shot 04-other-app
xcrun simctl launch $ID $B >/dev/null; sleep 8; shot 05-back
xcrun simctl terminate $ID $B; sleep 2; SIMCTL_CHILD_BREATH_TEST="setTimeout(() => { const T = BreathDebug.S.trk || {}, P = T.pts || [], G = P.slice(1).map((p, i) => (p.t || 0) - (P[i].t || 0)); console.error('BREATHTEST ' + JSON.stringify({ metres: T.m, points: P.length, state: T.state, gps: T.gps, longestPauseSec: Math.round(Math.max(0, ...G) / 1000), sec: Math.round((Date.now() - T.start) / 1000) })); }, 15000)" xcrun simctl launch $ID $B >/dev/null; sleep 45; shot 06-after-close
run "(() => { BreathDebug.go('me'); return 'me' })()"; sleep 40; shot 07-settings
kill $P 2>/dev/null || true; cut -c1-600 /tmp/shots/log.txt | tail -20
