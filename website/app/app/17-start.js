// timers, coming back to the app, the first draw
// ---------- timers & lifecycle ----------
let tickN = 0;
setInterval(() => {
  tickN++;
  if (S.trk && S.trk.state === 'run') { trkTick(); if (!real) S.demoSteps = (S.demoSteps || 0) + 2; }
  if (S.screen === 'track') updateTrack(); else updateMini();
  if (tickN % 5 === 0 && !document.hidden) refreshLive();
  if (tickN % 300 === 0 && recording()) twinPing(true);
  if (tickN % 45 === 0 && !document.hidden && Cloud.enabled) { const u = unreadN(); loadNotifs().then(() => { if (unreadN() !== u) render(true); }); }
  if (tickN % 300 === 0 && D.settings.health) syncDaily();
  if (S.breathe) { S.bt++; if (S.bt >= 60) { S.breathe = false; D.breaths.push(Date.now()); addPoints(2); save(); checkMissions(); checkBadges(); toast(t('breatheDone')); render(true); return; }
    const ph = Math.floor(S.bt / 4) % 2, o = document.getElementById('orb'); if (o) { o.style.transform = 'scale(' + (ph ? 0.62 : 1) + ')'; document.getElementById('bl').textContent = ph ? t('breatheOut') : t('breatheIn'); document.getElementById('bs').textContent = num(60 - S.bt) + ' ' + t('secLeft'); } }
}, 1000);
if (AppP) {
  AppP.addListener('backButton', () => goBack());
  // iPhone: a tapped reminder opens its page (on Android the alarm itself opens breath://open?care=id); 1000 + id = one that was put off
  if (IOS && Notif && Notif.addListener) Notif.addListener('localNotificationActionPerformed', (a) => { let i = +((a && a.notification) || {}).id; if (i > 1000 && i < 2000) i -= 1000; if (i === 101 || (i >= 210 && i <= 217)) onLink('breath://open?care=' + i); });
  AppP.addListener('appUrlOpen', (e) => onLink(e && e.url));
  try { AppP.getLaunchUrl().then((r) => { if (r && r.url) onLink(r.url); }).catch(() => {}); } catch (e) {}
  watchLook().then(() => S.screen === 'home' && render(true));
  AppP.addListener('resume', () => { updLook(); if (D.settings.autoGps) gpsLook(); if (S.hcHelp) watchLook().then(syncDaily).then(() => S.hcHelp && render(true)); else syncDaily(); pullAuto(); updateSoil(); refreshLive(); if (S.screen === 'home') render(true); if (S.screen === 'together' && !Array.isArray(S.feedList)) loadFeed(); cloudSync(); });
}
// Hooks for the automated tests (web demo only; never present in the Android app).
// what chat.js (loaded next) needs from inside this block
window.BreathApp = { eggAsk: (q) => (eggWord(EGG_ASK, q) ? (egg(9), true) : eggWord(EGG_HUG, q) && (egg(23), true)), morph, chatSeen, face, loadFaces, S, D, t, tf, esc, ic, num, LOC, render, toast, haptic, ICON, A, openPerson, loadGroups, loadGroupTab, isYoung, go, plug, native, save, onLink, openLink, stepsToday, streak, level, INFO_T, shareText, KINDS, cardText, cardTag, cardMap, socKeep: () => socKeep(), fillCards: () => { fillCards(); fillMoving(); } };
if (!native && (!WEBAPP || location.hostname === 'localhost')) window.BreathTest = { cofDays, tinyAct, A, rangeActs, voiceRange, dailyDir, statPing, backupText, planTick, gpOpen, loadGroups, loadDuels, daysAgo, stepReport, cloudSync, openTrack, trkStart, trkFinish, monthOf, INFO_T, twinPing, twinJoin, planOpen, planFind, planHere, postRoute, postSk, doVoice, voiceHeard, simplify, feed, parseLine, openShare, shareTpls, cropAsk, D, S, refreshNow, privateRoute, hav, drawShare, render, save, autoSegments, autoKm, onLink, trackToAct, goBack, BACK, combineActs, partAct, handleVoice, onVoice };
document.addEventListener('visibilitychange', () => { if (WEBAPP && recording() && S.trk.state === 'run') { const T = S.trk; if (document.hidden) T.hidAt = Date.now(); else { keepAwake(true); if (T.hidAt && Date.now() - T.hidAt > 15000) { T.brk = true; toast(t('webGap')); } T.hidAt = 0; } } if (!document.hidden) { seenBack(); if (S.trk && RouteP) { if (recording()) catchUp(); else gpsReady(false); } if (S.meSub === 'gps') loadGpsState(); if (S.pushPerm === 'denied') setupPush(false).then(() => render(true)); refreshLive(); loadNotifs().then(() => { if (unreadN()) render(true); }); if (S.screen === 'home' || S.screen === 'insights') render(true); } });
render();
healthAvailable().then((v) => { S.hcAvail = v; if (v && S.screen === 'home') render(true); });
if (D.settings.stepsOn) startSteps(); else syncDaily();
if (IOS) { D.settings.auto = false; D.settings.health = false; }   // no recording by itself and no Health yet on the iPhone
if (D.profile.onboarded) { checkMissions(); checkBadges(); updateSoil(); if (D.settings.auto) startAuto(false).then(pullAuto);
resumeRoute().catch(() => {});
if (D.settings.autoGps) gpsLook(); scheduleReminders(false).then(careLook); }
// ask for notifications right at the first start (once), before onboarding — like other messengers
if (Push && !D.settings.askedNotif) { D.settings.askedNotif = true; save();
  Push.checkPermissions().then((p) => (p.receive === 'granted' || p.receive === 'denied') ? p : Push.requestPermissions()).then((p) => { S.pushPerm = p.receive; if (p.receive === 'granted' && D.profile.onboarded) setupPush(false); }).catch(() => {}); }
if (native && Cap.DEBUG) window.BreathDebug = { planOpen, planFind, postRoute, postSk, combineActs, S, D, BMap: () => window.BMap, gpsReport, voiceReport, go, openTrack, trkStart, trkFinish, openShare, render, save, A, drawShare, resumeRoute, loadGpsState };
if (WEBAPP) { if (location.search.length > 3 && D.webLink !== location.search) { D.webLink = location.search; save(); onLink(location.href); } if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {}); }
loadRoutes().catch(() => {});
(async function checkSource() { if (Sys && Sys.source) try { const R = await Sys.source(), p = !!R.play; D.maker = R.maker || ''; if (!!D.play !== p) { D.play = p; save(); render(true); } } catch (e) {} updLook(); })();
if (D.profile.onboarded && Cloud.enabled && D.cloud.uid) { socLast(); setTimeout(() => { if (!document.hidden) { loadFeed(); Chat.loadChats(); } }, 2500); }   // ready before somebody opens Social
cloudSync().then(() => Promise.all([loadMyPage(), loadNotifs(), checkServer(), setupPush(true)])).then(() => { if (unreadN()) render(true); });
