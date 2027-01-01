// Breath chat (1.0.13): messenger-style conversations, one screen for direct and group chats.
// One thread per person/group (mine on one side, theirs on the other), day separators, ticks (✓ sent, ✓✓ read),
// replies (tap a message → Reply, or swipe it), photos, voice notes, copy/delete/report, and a unified chats list.
// Loaded after www/app/*.js and uses its helpers (S, D, t, tf, esc, ic, render, toast, Cloud …).
{   // block scope: the names below stay private to this file
/* global Cloud */
const { morph, S, D, t, tf, esc, ic, num, LOC, render, toast, haptic, ICON, A, openPerson, face, loadFaces, loadGroups, loadGroupTab, plug, onLink, openLink, shareText, KINDS, cardText, cardMap, fillCards, socKeep, chatSeen: seen } = window.BreathApp;
const Sys = plug('BreathSystem');

Object.assign(ICON, {   // Tabler Icons (MIT)
  clip: '<path d="M15 7l-6.5 6.5a1.5 1.5 0 0 0 3 3l6.5 -6.5a3 3 0 0 0 -6 -6l-6.5 6.5a4.5 4.5 0 0 0 9 9l6.5 -6.5"/>',
  poll: '<path d="M3 13a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -6"/><path d="M15 9a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -10"/><path d="M9 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -14"/><path d="M4 20h14"/>',
  toend: '<path d="M7 7l5 5l5 -5"/><path d="M7 13l5 5l5 -5"/>',
  image: '<path d="M15 8h.01"/><path d="M3 6a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v12a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3v-12"/><path d="M3 16l5 -5c.928 -.893 2.072 -.893 3 0l5 5"/><path d="M14 14l1 -1c.928 -.893 2.072 -.893 3 0l3 3"/>',
  reply: '<path d="M9 14l-4 -4l4 -4"/><path d="M5 10h11a4 4 0 1 1 0 8h-1"/>',
  link: '<path d="M9 15l6 -6"/><path d="M11 6l.463 -.536a5 5 0 0 1 7.071 7.072l-.534 .464"/><path d="M13 18l-.397 .534a5.068 5.068 0 0 1 -7.127 0a4.972 4.972 0 0 1 0 -7.071l.524 -.463"/>',
  cal: '<path d="M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12"/><path d="M16 3v4"/><path d="M8 3v4"/><path d="M4 11h16"/>',
  pencil: '<path d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4"/><path d="M13.5 6.5l4 4"/>',
  alarm: '<path d="M5 13a7 7 0 1 0 14 0a7 7 0 1 0 -14 0"/><path d="M12 10l0 3l2 0"/><path d="M7 4l-2.75 2"/><path d="M17 4l2.75 2"/>',
  fwd: '<path d="M15 14l4 -4l-4 -4"/><path d="M19 10h-11a4 4 0 1 0 0 8h1"/>',
  tack: '<path d="M15 4.5l-4 4l-4 1.5l-1.5 1.5l7 7l1.5 -1.5l1.5 -4l4 -4"/><path d="M9 15l-4.5 4.5"/><path d="M14.5 4l5.5 5.5"/>',
  bellOff: '<path d="M9.346 5.353c.21 -.129 .428 -.246 .654 -.353a2 2 0 1 1 4 0a7 7 0 0 1 4 6v3m-1 3h-13a4 4 0 0 0 2 -3v-3a6.996 6.996 0 0 1 1.273 -3.707"/><path d="M9 17v1a3 3 0 0 0 6 0v-1"/><path d="M3 3l18 18"/>'
});

(function chatStyles() {
  const st = document.createElement('style');
  st.textContent = `
.tg,.scr.tgw{--me:#E6FBCF;--it:#fff;--mt:#6C7F6B;--mtme:#4E9A4A;--ac:#2F8F4E;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140' viewBox='0 0 140 140'%3E%3Cg fill='none' stroke='%23fff' stroke-width='2' stroke-linecap='round' opacity='.5'%3E%3Cpath d='M-5 120 C 30 95, 45 130, 80 100 S 120 70, 150 85' stroke-dasharray='2 9'/%3E%3Ccircle cx='96' cy='34' r='9'/%3E%3Ccircle cx='122' cy='34' r='9'/%3E%3Cpath d='M96 34l9-14h10l7 14M105 20l-3-5h-5M115 20l3-6h5'/%3E%3Cpath d='M28 30c0-8 6-13 13-13 0 8-6 13-13 13zm0 0 6-6'/%3E%3C/g%3E%3Cg fill='%23fff' opacity='.4'%3E%3Cellipse cx='30' cy='72' rx='4' ry='7' transform='rotate(-15 30 72)'/%3E%3Cellipse cx='42' cy='62' rx='4' ry='7' transform='rotate(-15 42 62)'/%3E%3Cellipse cx='66' cy='136' rx='4' ry='7' transform='rotate(-15 66 136)'/%3E%3C/g%3E%3C/svg%3E"),linear-gradient(165deg,#D9E7C3 0%,#BFD9B2 48%,#A5CDB4 100%);background-size:140px 140px,cover;color:#0F1A14;z-index:30;overflow:hidden}
.tg-h{display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--card);color:var(--ink);box-shadow:0 1px 0 var(--line);min-height:64px;flex:none}
.tg-h .who{flex:1;min-width:0;display:flex;align-items:center;gap:10px;background:none;border:0;color:inherit;text-align:start;min-height:48px;padding:0}
.tg-h .who b{display:block;font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tg-h .who small{color:var(--mut);font-size:13px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tg-av{width:42px;height:42px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:18px;object-fit:cover}
.tg-rx{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0 2px;clear:both}.tg-rx button{border:0;border-radius:999px;padding:2px 10px;font-size:15px;font-weight:700;background:rgba(47,143,78,.13);color:inherit;cursor:pointer;min-height:34px;min-width:44px}.tg-rx button.mine{background:#2F8F4E;color:#fff}
.tg-emo{display:flex;justify-content:space-around;padding:4px 0 8px;border-bottom:1px solid var(--line);margin-bottom:4px}.tg-emo button{font-size:24px;background:none;border:0;min-width:44px;min-height:44px;cursor:pointer;justify-content:center;padding:0}
.tg-pin{display:flex;align-items:center;gap:10px;width:100%;border:0;background:var(--card);color:var(--ink);padding:8px 14px;border-bottom:1px solid var(--line);text-align:start;font:inherit;cursor:pointer;min-height:48px}.tg-pin span span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px;color:var(--mut)}.tg-pin b{font-size:13px;color:#34A853}
.tg-search{display:flex;gap:6px;align-items:center;padding:6px 10px;background:var(--card);border-bottom:1px solid var(--line)}.tg-search input{flex:1;min-height:40px;border-radius:999px;border:1px solid var(--line);padding:0 14px;font:inherit;background:var(--bg);color:var(--ink)}
.tg-found{max-height:40%;overflow-y:auto;background:var(--card);border-bottom:1px solid var(--line)}.tg-found button{display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:center;width:100%;padding:10px 14px;border:0;border-bottom:1px solid var(--line);background:none;color:inherit;font:inherit;text-align:start;cursor:pointer}.tg-found span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.tg-b.flash{animation:flash 1.5s ease}@keyframes flash{0%,60%{box-shadow:0 0 0 3px #34A853}}
.tg-q[data-q]{cursor:pointer}
.tg-card{display:block;min-width:220px;max-width:280px;border-radius:14px;overflow:hidden;background:var(--card);border:1px solid var(--line);margin-bottom:4px;color:var(--ink)}
.tg-card-h{display:flex;align-items:center;gap:8px;padding:10px 12px;color:#fff}
.tg-card-r{display:flex;justify-content:space-around;gap:6px;padding:10px 6px}
.tg-card-r span{display:flex;flex-direction:column;align-items:center}.tg-card-r b{font-size:17px}.tg-card-r small{font-size:11px;color:var(--mut)}
.tg-av.lg{width:54px;height:54px;font-size:22px}
.tg-body{flex:1;min-height:0;touch-action:pan-y;overflow-y:auto;overflow-x:hidden;overflow-anchor:none;display:flex;flex-direction:column-reverse;direction:ltr}.tg-rows{flex:1 0 auto;padding:10px 10px 8px;display:flex;flex-direction:column;gap:2px}   /* mine right, theirs left in every language, like Telegram */
.tg-day{align-self:center;background:rgba(56,92,60,.46);color:#fff;font-size:13px;font-weight:700;border-radius:999px;padding:4px 12px;margin:10px 0 6px;}
.tg-row{display:flex;align-items:flex-end;justify-content:flex-start;gap:6px;transition:transform .15s;position:relative}
.tg-row.me{justify-content:flex-end}.tg-row.first{margin-top:6px}
.tg-row>.av{width:36px;flex:none;padding:0;border:0;background:none;min-height:0;line-height:0}.tg-row>.av .tg-av{width:36px;height:36px;font-size:15px}
.tg-b{--bg:var(--it);max-width:min(82%,440px);min-width:64px;background:var(--bg);color:#0F1A14;border-radius:18px;padding:6px 11px;box-shadow:0 1px 1.5px rgba(40,60,40,.16);overflow-wrap:anywhere;cursor:pointer;position:relative;font-size:16px;line-height:1.42;text-align:start}
.g .tg-b{max-width:min(78%,440px)}
.tg-row:not(.me):not(.first) .tg-b{border-top-left-radius:6px}.tg-row:not(.me) .tg-b{border-bottom-left-radius:6px}
.tg-row.me .tg-b{--bg:var(--me);border-bottom-right-radius:6px}.tg-row.me:not(.first) .tg-b{border-top-right-radius:6px}
.tg-tail{position:absolute;bottom:0;width:11px;height:17px;fill:var(--bg);left:-6px}.tg-row.me .tg-tail{left:auto;right:-6px;transform:scaleX(-1)}
.tg-b.sel{outline:3px solid #34A853}
.tg-n{display:block;font-size:14px;font-weight:800;line-height:1.35;margin-bottom:1px}
.tg-t{display:block;white-space:pre-wrap;text-align:start}.tg-t::after{content:"";display:block;clear:both}
.tg-q{display:flex;align-items:center;gap:8px;border-inline-start:3px solid var(--c);background:color-mix(in srgb,var(--c) 13%,transparent);border-radius:7px;padding:4px 9px;margin:3px 0 4px;font-size:14px;line-height:1.35;cursor:pointer;max-width:100%;overflow:hidden}
.tg-q>span{min-width:0;flex:1}.tg-q b,.tg-q small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tg-q b{color:var(--c);font-size:14px}.tg-q small{font-size:14px;opacity:.82}
.tg-q img{width:36px;height:36px;border-radius:6px;object-fit:cover;flex:none;background:rgba(0,0,0,.08)}
.tg-m{float:inline-end;margin-inline-start:12px;margin-top:7px;font-size:12px;color:var(--mt);display:inline-flex;gap:3px;align-items:center;line-height:1;white-space:nowrap;user-select:none}.tg-m>span{display:inline-flex;gap:3px;align-items:center}
.tg-row.me .tg-m{color:var(--mtme)}.tg-m svg{flex:none}.tg-m .rd{color:#2B9BE8;display:inline-flex}
.tg-b.med{padding:3px}.tg-b.med .tg-t{padding:4px 8px 3px}.tg-b.med .tg-n,.tg-b.med .tg-q{margin-inline:7px}.tg-b.med .tg-rx{padding:0 6px 4px}
.tg-b.med>.tg-m,.tg-row.bige .tg-m,.stkb .tg-m{position:absolute;right:9px;bottom:9px;margin:0;background:rgba(20,40,25,.5);color:#fff!important;border-radius:999px;padding:4px 8px}.tg-b.med>.tg-m .rd{color:#9ED8FF}
.tg-img{display:block;width:auto;max-width:100%;max-height:340px;min-width:150px;min-height:110px;border-radius:15px;background:rgba(0,0,0,.08);object-fit:cover}
.tg-v{display:flex;align-items:center;gap:10px;min-width:200px}
.tg-v button{width:42px;height:42px;border-radius:50%;border:0;background:#34A853;color:#fff;display:flex;align-items:center;justify-content:center;flex:none}
.tg-wave{flex:1;height:6px;border-radius:3px;background:rgba(0,0,0,.14);overflow:hidden}.tg-wave i{display:block;height:100%;width:0;background:#34A853}
.tg-reply{display:flex;align-items:center;gap:8px;padding:7px 4px 7px 12px;color:var(--ink);border-bottom:1px solid var(--line)}[dir=rtl] .tg-reply{padding:7px 12px 7px 4px}
.tg-reply .grow{--c:#2F8F4E;border-inline-start:3px solid var(--c);background:color-mix(in srgb,var(--c) 12%,transparent);border-radius:7px;padding:4px 9px;min-width:0;display:flex;gap:8px;align-items:center;font-size:14px;line-height:1.35}
.tg-reply .grow>span{min-width:0}.tg-reply b{color:var(--c)!important}.tg-reply b,.tg-reply small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tg-reply small{font-size:14px;color:var(--mut)}.tg-reply img{width:36px;height:36px;border-radius:6px;object-fit:cover;flex:none}
.tg-in{display:flex;align-items:flex-end;gap:7px;padding:4px 8px calc(8px + env(safe-area-inset-bottom));flex:none}
.tg-pill{flex:1;min-width:0;background:var(--card);color:var(--ink);border-radius:25px;box-shadow:0 1px 3px rgba(40,60,40,.2);overflow:hidden}.tg-line{display:flex;align-items:flex-end}
.tg-in textarea{flex:1;min-width:0;border:0;background:none;color:var(--ink);padding:13px 2px 12px;font:inherit;font-size:16.5px;line-height:1.45;resize:none;max-height:132px;min-height:50px;outline:none}
.tg-in textarea:placeholder-shown{direction:ltr}[dir=rtl] .tg-in textarea:placeholder-shown{direction:rtl}
.tg-line .tg-ic{width:46px;height:50px}.tg-in>.tg-ic.go{width:50px;height:50px;box-shadow:0 1px 3px rgba(40,60,40,.25)}
.tg-ic{width:46px;height:46px;border-radius:50%;border:0;background:none;color:var(--mut);display:flex;align-items:center;justify-content:center;flex:none}
.tg-ic.go{background:#2F8F4E;color:#fff}
.tg-rec{flex:1;display:flex;align-items:center;gap:10px;color:#D93025;font-weight:800;min-height:50px;padding:0 4px}
.tg-rec .dot{width:12px;height:12px;border-radius:50%;background:#D93025;animation:tgb 1s infinite}@keyframes tgb{50%{opacity:.2}}
.tg-menu{position:absolute;inset:0;background:rgba(0,0,0,.35);display:flex;align-items:flex-end;z-index:5}
.tg-menu .card{width:100%;border-radius:24px 24px 0 0;display:flex;flex-direction:column;gap:2px;padding:12px}
.tg-menu button{display:flex;align-items:center;gap:14px;background:none;border:0;color:var(--ink);font:inherit;font-size:16px;font-weight:700;min-height:52px;padding:0 12px;border-radius:14px;text-align:start}
.tg-menu button:active{background:var(--bg)}
.tg-view{position:absolute;inset:0;background:#000;z-index:6;display:flex;align-items:center;justify-content:center}.tg-view img{max-width:100%;max-height:100%}
.tg-list .r{display:flex;gap:12px;align-items:center;padding:9px 4px;cursor:pointer;border-radius:14px}
.tg-list .r:active{background:var(--bg)}
[dir=rtl] .tg-h>.tg-ic:first-child svg{transform:scaleX(-1)}
.tg-list .mid{flex:1;min-width:0;border-bottom:1px solid var(--line);padding-bottom:9px}
.tg-list .top{display:flex;gap:8px;align-items:baseline}.tg-list .top b{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:16.5px}
.tg-list .top small{color:var(--mut);font-size:12.5px;flex:none}
.tg-list .bot{display:flex;gap:8px;align-items:center;color:var(--mut);font-size:14.5px}.tg-list .bot span{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tg-list .un{min-width:24px;height:24px;border-radius:12px;background:#34A853;color:#fff;font-size:12.5px;font-weight:800;display:flex;align-items:center;justify-content:center;padding:0 7px}
.tg-row::after{content:"";position:absolute;right:-46px;top:50%;width:34px;height:34px;margin-top:-17px;border-radius:50%;background:rgba(56,92,60,.5) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M9 14l-4-4l4-4M5 10h11a4 4 0 1 1 0 8h-1'/%3E%3C/svg%3E") center/18px no-repeat;opacity:0;transition:opacity .12s}.tg-row.pull::after{opacity:1}
.tg-list .un.at2{background:#2F8F4E;padding:0 6px}
.tg-fab{margin:8px 4px 4px;align-self:flex-end;width:58px;height:58px;border-radius:50%;border:0;background:#34A853;color:#fff;box-shadow:0 6px 16px rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center}
.tg-row.pop .tg-b{animation:tgpop .22s ease-out}@keyframes tgpop{from{transform:scale(.6) translateY(24px);opacity:0}}
.tg-b.beat{animation:tgbeat .35s ease-out}@keyframes tgbeat{40%{transform:scale(1.05)}}
.tg-row.bige .tg-b{background:none!important;box-shadow:none;font-size:48px;line-height:1.2;padding:0 4px 24px;min-width:90px}.tg-row.bige .tg-tail,.stkb .tg-tail{display:none}.tg-row.bige .tg-m,.stkb .tg-m{bottom:0;right:4px}
.tg-b.stkb{background:none!important;box-shadow:none;padding:0 0 26px}.stk{display:inline-flex;flex-direction:column;align-items:center}.stk b{margin-top:-6px;background:#fff;color:#28603F;border-radius:999px;padding:3px 12px;font-size:14px;box-shadow:0 1px 3px rgba(0,0,0,.18)}
.stkg{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.tg-menu .stkg button{padding:8px 0;justify-content:center}.stkg .stk b{font-size:11.5px;padding:2px 8px;margin-top:-2px}
.attg{display:flex;justify-content:space-around;padding:10px 0}.tg-menu .attg button{flex-direction:column;gap:8px;font-size:13px;padding:6px;flex:1;justify-content:flex-start;text-align:center}.attg span{width:56px;height:56px;border-radius:50%;color:#fff;display:flex;align-items:center;justify-content:center}
.tg-bars{display:flex;align-items:center;gap:2px;height:26px;flex:1}.tg-bars i{width:3px;border-radius:2px;background:rgba(0,0,0,.24)}.tg-bars i.on{background:#34A853}[data-theme=dark] .tg-bars i{background:rgba(255,255,255,.3)}[data-theme=dark] .tg-bars i.on{background:#6FC27F}
.tg-v .spd{width:44px;height:30px;min-height:30px;border-radius:999px;background:rgba(52,168,83,.16);color:#1E7E34;font-weight:800;font-size:13px}[data-theme=dark] .tg-v .spd{color:#9BE7C4}
.tg-end{position:absolute;bottom:76px;inset-inline-end:14px;width:46px;height:46px;border-radius:50%;background:var(--card);color:var(--mut);box-shadow:0 2px 10px rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;z-index:3}.tg-end[hidden],#cvStk[hidden]{display:none}
.poll{min-width:230px;display:flex;flex-direction:column;gap:4px;white-space:normal}.poll>b{font-size:16.5px}.poll small{opacity:.7}.poll button{display:flex;gap:10px;align-items:center;min-height:44px;text-align:start;width:100%}.poll .pn{width:40px;font-weight:800;font-size:13px;flex:none}.poll .pn i{display:block;width:20px;height:20px;border-radius:50%;border:2px solid #34A853}.poll u{display:block;height:5px;border-radius:3px;background:#34A853;margin-top:4px;transition:width .3s}.poll .me .grow>span{font-weight:800}
[data-theme=dark] .tg,[data-theme=dark] .scr.tgw{--me:#245A41;--it:#1E293B;--mt:#94A3B8;--mtme:#A5D3B0;--ac:#7FD39A;color:#EAF2EC;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140' viewBox='0 0 140 140'%3E%3Cg fill='none' stroke='%23fff' stroke-width='2' stroke-linecap='round' opacity='.07'%3E%3Cpath d='M-5 120 C 30 95, 45 130, 80 100 S 120 70, 150 85' stroke-dasharray='2 9'/%3E%3Ccircle cx='96' cy='34' r='9'/%3E%3Ccircle cx='122' cy='34' r='9'/%3E%3Cpath d='M96 34l9-14h10l7 14M105 20l-3-5h-5M115 20l3-6h5'/%3E%3Cpath d='M28 30c0-8 6-13 13-13 0 8-6 13-13 13zm0 0 6-6'/%3E%3C/g%3E%3Cg fill='%23fff' opacity='.05'%3E%3Cellipse cx='30' cy='72' rx='4' ry='7' transform='rotate(-15 30 72)'/%3E%3Cellipse cx='42' cy='62' rx='4' ry='7' transform='rotate(-15 42 62)'/%3E%3Cellipse cx='66' cy='136' rx='4' ry='7' transform='rotate(-15 66 136)'/%3E%3C/g%3E%3C/svg%3E"),linear-gradient(165deg,#0F1A24,#0B1614);background-size:140px 140px,cover}
[data-theme=dark] .tg-b{color:#EAF2EC}[data-theme=dark] .tg-q{background:color-mix(in srgb,var(--c) 22%,transparent)}[data-theme=dark] .tg-m .rd{color:#7CC8FF}[data-theme=dark] .tg-link,[data-theme=dark] .tg .at{color:#8FC9FF!important}
`;
  document.head.appendChild(st);
})();

// ---------- "typing…" over Supabase Realtime (broadcast only: nothing is stored) ----------
const Live = (() => {
  let ws = null, ref = 0, hb = null, retry = null; const subs = {};
  const cfg = window.BREATH_CONFIG || {};
  const url = () => (cfg.supabaseUrl || '').replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(cfg.supabaseAnonKey || '') + '&vsn=1.0.0';
  const send = (topic, event, payload) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ topic, event, payload, ref: String(++ref) })); };
  const join = (topic) => send(topic, 'phx_join', { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, private: false }, access_token: D.cloud.token || cfg.supabaseAnonKey });
  function connect() {
    if (!cfg.supabaseUrl || (ws && ws.readyState < 2) || typeof WebSocket === 'undefined') return;
    try { ws = new WebSocket(url()); } catch (e) { return; }
    ws.onopen = () => { clearInterval(hb); hb = setInterval(() => send('phoenix', 'heartbeat', {}), 25000); Object.keys(subs).forEach(join); };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m.event === 'broadcast' && subs[m.topic] && m.payload) subs[m.topic](m.payload.event, m.payload.payload || {}); };
    ws.onclose = () => { clearInterval(hb); clearTimeout(retry); if (Object.keys(subs).length) retry = setTimeout(connect, 4000); };
    ws.onerror = () => {};
  }
  return {
    on(topic, fn) { topic = 'realtime:' + topic; subs[topic] = fn; if (ws && ws.readyState === 1) join(topic); else connect(); return topic; },
    off(topic) { if (!topic) return; send(topic, 'phx_leave', {}); delete subs[topic]; if (!Object.keys(subs).length && ws) { try { ws.close(); } catch (e) {} ws = null; } },
    say(topic, event, payload) { send(topic, 'broadcast', { type: 'broadcast', event, payload }); }
  };
})();

window.Chat = (() => {
  const COLORS = ['#E17076', '#7BC862', '#E5CA77', '#65AADD', '#A695E7', '#EE7AAE', '#6EC9CB', '#FAA774'];
  const colorOf = (id) => { let h = 0; for (const c of String(id || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; };
  const urls = new Map();   // media path -> object URL (filled as files arrive)
  let poll = null, audio = null, rec = null, recTimer = null, stick = true, liveTopic = null, lastSaid = 0, typingTimer = null;
  // one broadcast room per conversation: the two ids in order (direct) or the group id
  function listen() {
    const c = S.cv; if (!c || !D.cloud.uid) return;
    const room = c.k === 'dm' ? 'typing-' + [D.cloud.uid, c.id].sort().join('-') : 'typing-g-' + c.id;
    liveTopic = Live.on(room, (ev, p) => {
      if (S.cv !== c || p.uid === D.cloud.uid) return;
      if (ev === 'typing') { c.typing = p.name || c.name; showTyping(); clearTimeout(typingTimer); typingTimer = setTimeout(() => { c.typing = null; showTyping(); }, 4500); }
      if (ev === 'sent') { c.typing = null; showTyping(); pull(); }
    });
  }
  function showTyping() { const el = document.getElementById('cvSub'), c = S.cv; if (!el || !c) return;
    el.textContent = c.typing ? (c.k === 'g' ? tf('typingG', { n: c.typing }) : t('typing')) : (c.sub || t(c.k === 'g' ? 'gInfoTap' : 'dmInfoTap')); el.style.color = c.typing ? '#34A853' : ''; }
  function saidTyping() { if (!liveTopic || Date.now() - lastSaid < 2500) return; lastSaid = Date.now(); Live.say(liveTopic, 'typing', { uid: D.cloud.uid, name: (D.profile.name || '').slice(0, 24) }); }

  const avatar = (src, name, id, cls) => /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src || '')
    ? `<img class="tg-av ${cls || ''}" src="${src}" alt="">` : `<div class="tg-av ${cls || ''}" style="background:${colorOf(id)}" aria-hidden="true">${esc((name || '?').trim().slice(0, 1).toUpperCase())}</div>`;
  let HM = {};   // one clock for each language: making a new one for every message was the slowest part of drawing a chat
  const hhmm = (ts) => (HM[LOC()] = HM[LOC()] || new Intl.DateTimeFormat(LOC(), { hour: '2-digit', minute: '2-digit' })).format(new Date(ts));
  const dayKey = (ts) => { const d = new Date(ts); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); };
  function dayLabel(ts) {
    const d = new Date(ts), now = new Date(), y = new Date(now); y.setDate(now.getDate() - 1);
    const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
    if (dayKey(d) === dayKey(now)) return cap(t('todayW'));
    if (dayKey(d) === dayKey(y)) return cap(t('yesterday'));
    return d.toLocaleDateString(LOC(), { day: 'numeric', month: 'long', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) });
  }
  function listTime(ts) {
    if (!ts) return ''; const d = new Date(ts), age = Date.now() - d.getTime();
    if (dayKey(d) === dayKey(new Date())) return hhmm(ts);
    if (age < 6 * 864e5) return d.toLocaleDateString(LOC(), { weekday: 'short' });
    return d.toLocaleDateString(LOC(), { day: 'numeric', month: 'short' });
  }
  // shared Breath cards travel as ⟦breath:{json}⟧ inside a message (1.0.17)
  const CARD_RE = /\u27E6breath:(\{[^\u27E7]{1,600}\})\u27E7/;
  const cardOf = (body) => { const m = CARD_RE.exec(body || ''); if (!m) return null; try { const c = JSON.parse(m[1]); return c && typeof c === 'object' && ['act', 'day', 'week', 'ch', 'sum'].includes(c.t) ? c : null; } catch (e) { return null; } };
  const noCard = (body) => String(body || '').replace(CARD_RE, '').trim();
  // Sapling stickers: a mood of the app's own mascot and a short word (nothing is downloaded)
  const STK = { hello: 'wave', bravo: 'cheer', go: 'walk', wow: 'wow', night: 'sleepy', calm: 'calm', thanks: 'happy', earth: 'cheer' };
  const sticker = (k, z) => STK[k] ? `<span class="stk">${window.Nafi(STK[k], z || 132, { hello: 2, bravo: 5, go: 1, wow: 3, night: 2, calm: 4, thanks: 3, earth: 5 }[k])}<b dir="auto">${t('stk_' + k)}</b></span>` : `<span>🌱</span>`;
  const pollOf = (b) => { try { const j = JSON.parse(b); return j && typeof j.q === 'string' && Array.isArray(j.o) ? { q: j.q, o: j.o.slice(0, 8).map(String) } : null; } catch (e) { return null; } };
  const preview = (kind, body) => kind === 'sticker' ? '🌱 ' + t('sticker') : kind === 'poll' ? '📊 ' + ((pollOf(body) || {}).q || t('poll')) : kind === 'image' ? '📷 ' + (body || t('photo')) : kind === 'voice' ? '🎤 ' + t('voiceMsg') : (cardOf(body) ? '🌿 ' : '') + noCard(body);
  function cardHtml(c) { const n = (v, d) => num(+v || 0, d), K = c.k && KINDS[c.k];
    const icon = c.t === 'ch' ? 'flag' : c.t === 'act' && K ? K.ic : 'leaf', bg = c.t === 'ch' ? 'linear-gradient(135deg,#F59E0B,#B45309)' : 'linear-gradient(135deg,#10B981,#047857)';
    const title = c.t === 'act' ? t(c.k) : c.t === 'day' ? new Date(+c.d || Date.now()).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'short' }) : c.t === 'week' ? t('cardWeekTitle') : esc(String(c.n || '').slice(0, 80));
    const rows = c.t === 'act' ? [[n(c.km, 1), t('km')], [n(Math.max(1, Math.round((+c.s || 0) / 60))), 'min'], [n(c.c, 2), 'kg CO₂']]
      : c.t === 'day' ? [[n(c.st), t('steps')], [n(c.km, 1), t('km')], [n(c.c, 2), 'kg CO₂']]
      : c.t === 'week' || c.t === 'sum' ? [[n(c.km, 1), t('km')], [n(c.t === 'sum' ? c.m : c.n), t('cardActs')], [n(c.c, 2), 'kg CO₂']] : [];
    return `<span class="tg-card" ${c.t === 'ch' ? 'data-a="cv-card-ch" role="button" tabindex="0"' : ''}>${cardMap(c)}<span class="tg-card-h" style="background:${bg}">${ic(icon, 18)}<b dir="auto">${title}</b></span>
      ${rows.length ? `<span class="tg-card-r">${rows.map((r) => `<span><b>${r[0]}</b><small>${r[1]}</small></span>`).join('')}</span>` : `<span class="tg-card-r" style="padding:10px 12px">${esc(t('cardChOpen'))}</span>`}</span>`; }
  // web addresses in messages become tappable; Breath invite links (decelio.com/join…) open right here in the app
  const linkify = (txt) => String(txt || '').split(/(https?:\/\/[^\s<>"']+)/).map((x, i) => { if (!(i % 2)) return window.Mention ? Mention.text(x) : esc(x); const u = esc(x), raw = x; return `<span role="link" tabindex="0" class="tg-link" data-a="cv-link" data-v="${esc(raw)}" style="color:#1D73D2;text-decoration:underline;overflow-wrap:anywhere;cursor:pointer">${u}</span>`; }).join('');
  const fmtSecs = (s) => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  // on a phone Enter makes a new line and the green button sends (like Telegram); with a real keyboard Enter sends
  // in the app always: some phones name a mouse as their first pointer, and then Enter would send
  const touch = () => !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) || (!!window.matchMedia && matchMedia('(pointer: coarse)').matches);
  const drafts = {};   // what was written but not sent, for each chat, while the app is open
  // ---------- open / load / close ----------
  async function open(k, id, name, extra) {
    extra = extra || {};
    S.cv = { k, id, name: name || '', sub: extra.sub || '', avatar: extra.avatar || '', msgs: null, reply: null, menu: null, rec: null, view: null };
    S.bell = false; S.person = null; stick = true; render(true);
    listen(); if (Sys) Sys.clearChat({ chat: (k === 'dm' ? 'dm:' : 'g:') + id }).catch(() => {});
    await load(); start();
  }
  async function load() {
    const c = S.cv; if (!c) return;
    try { c.msgs = c.k === 'dm' ? await Cloud.dmThread2(c.id) : await Cloud.groupChat2(c.id); }
    catch (e) { if (S.cv === c) c.msgs = 'error'; }
    if (S.cv !== c) return;
    loadReacts(c); (c.k === 'g' ? Cloud.groupPinned(c.id) : Cloud.dmPinned(c.id)).then((p) => { if (S.cv === c) { c.pin = p; render(true); } }).catch(() => {});
    if (c.k === 'g') { Cloud.groupRead(c.id).catch(() => {}); if (!c.name) { const g = [].concat(S.gchats || [], S.groups || []).find((x) => x.id === c.id); if (g) { c.name = g.name; c.sub = tf('nMembers', { n: num(+g.members) }); } } }
    if (Array.isArray(c.msgs)) seen(c.k, c.id, c.msgs); stick = true; render(true); if (c.k === 'g' && Array.isArray(c.msgs)) loadFaces(c.msgs.map((m) => m.author));
  }
  async function pull() {
    const c = S.cv; if (!c || !Array.isArray(c.msgs)) return;
    const known = c.msgs.filter((m) => !m.pending && !m.local), last = known.length ? known[known.length - 1].created_at : null;
    try {
      const add = c.k === 'dm' ? await Cloud.dmThread2(c.id, last) : await Cloud.groupChat2(c.id, last);
      if (S.cv !== c || !Array.isArray(c.msgs)) return;
      // c.msgs may have grown while we waited: what is being sent right now always stays on the screen
      const mix = (srv) => { const ids = new Set(srv.map((m) => m.id)); return srv.concat(c.msgs.filter((m) => (m.pending || m.local) && !ids.has(m.id))); };
      // ticks: re-read the whole thread now and then so "read" marks update; otherwise only new messages are added
      if (c.k === 'dm' && (c.tick = (c.tick || 0) + 1) % 3 === 0) { const all = await Cloud.dmThread2(c.id); if (S.cv === c && Array.isArray(all)) { const sig = (L) => JSON.stringify(L.map((m) => [m.id, m.read, m.edited_at, m.pending])), M = mix(all); if (sig(M) !== sig(c.msgs)) { c.msgs = M; render(true); } if (!document.hidden) seen(c.k, c.id, c.msgs); } return; }
      if (!add || !add.length) return;
      const byId = new Map(add.map((m) => [m.id, m])), have = c.msgs.filter((m) => !m.pending && !m.local), ids = new Set(have.map((m) => m.id));
      c.msgs = mix(have.map((m) => byId.get(m.id) || m).concat(add.filter((m) => !ids.has(m.id))));
      if (c.k === 'g') Cloud.groupRead(c.id).catch(() => {}); if (!document.hidden) seen(c.k, c.id, c.msgs);
      render(true); loadReacts(c);
    } catch (e) { /* keep what we have */ }
    if ((c.rt = (c.rt || 0) + 1) % 4 === 0) loadReacts(c);
  }
  // reactions for the messages on screen (1.0.18)
  async function loadReacts(c) { if (!c || !Array.isArray(c.msgs)) return; loadPolls(c); const ids = c.msgs.filter((m) => !m.pending && !m.local).slice(-200).map((m) => m.id); if (!ids.length) return;
    try { const r = await Cloud.reactionsOf(c.k === 'dm' ? 'dm' : 'g', ids); if (S.cv !== c) return; const map = {}; (r || []).forEach((x) => { (map[x.msg_id] = map[x.msg_id] || []).push(x); });
      if (JSON.stringify(map) !== JSON.stringify(c.reacts || {})) { c.reacts = map; render(true); } } catch (e) { /* older server: no reactions */ } }
  function jump(id) { const q = () => document.querySelector('#cvBox .tg-b[data-mid="' + CSS.escape(id) + '"]'); let el = q(); if (!el && S.cv && Array.isArray(S.cv.msgs)) { const i = S.cv.msgs.findIndex((m) => m.id === id), b = document.getElementById('cvBox'); if (i >= 0 && b) { stick = false; S.cv.lim = S.cv.msgs.length - i + 20; fillBox(b); pics(b); el = q(); } } if (!el) { toast(t('msgOld')); return; } stick = false;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); }
  async function openInfo(id) { const c = S.cv; if (!c) return; c.menu = null; c.info = { id, rows: null }; render(true);
    try { const r = await Cloud.msgInfo(c.k === 'dm' ? 'dm' : 'g', id); if (S.cv === c && c.info && c.info.id === id) { c.info.rows = r || []; render(true); } }
    catch (e) { if (S.cv === c && c.info) { c.info.rows = 'error'; render(true); } } }
  const EMO = ['👍', '❤️', '🌿', '👏', '😂', '🔥'];
  function start() { clearInterval(poll); poll = setInterval(() => { if (S.cv && !document.hidden) pull(); }, 4000); }
  function close() {
    clearInterval(poll); poll = null; Live.off(liveTopic); liveTopic = null; stopRec(false); if (audio) { audio.pause(); audio = null; } S.cvPlay = null;
    S.cv = null; render(true); if (S.screen === 'together') loadChats();
  }
  const chatKey = (k, id) => (k === 'dm' ? 'dm:' : 'g:') + id;
  const muted = (k, id) => !!(S.mutes && S.mutes[chatKey(k, id)]);
  // h = hours, -1 = for good, 0 = not any more
  async function setMute(k, id, h) { const key = chatKey(k, id);
    try { await Cloud.chatMute(key, h === -1 ? null : h); S.mutes = Object.assign({}, S.mutes); if (h === 0) delete S.mutes[key]; else S.mutes[key] = h === -1 ? true : new Date(Date.now() + h * 36e5).toISOString(); toast(t(h === 0 ? 'unmuted' : 'mutedOk')); }
    catch (e) { toast(t(e.network ? 'netErr' : 'cloudErr')); } }
  async function loadChats() {
    if (!Cloud.enabled) return;
    try { const [d, g, m] = await Promise.all([Cloud.dmChats(), Cloud.groupChats(), Cloud.myMutes().catch(() => [])]); S.dmchats = d || []; S.gchats = g || []; S.mutes = {}; (m || []).forEach((x) => { S.mutes[x.chat] = x.until || true; }); socKeep(); } catch (e) { if (!Array.isArray(S.dmchats)) S.dmchats = 'error'; }
    if (S.screen === 'together') render(true);
  }
  const unreadTotal = () => (Array.isArray(S.dmchats) ? S.dmchats : []).reduce((a, x) => a + (+x.unread || 0), 0) + (Array.isArray(S.gchats) ? S.gchats : []).reduce((a, x) => a + (+x.unread || 0), 0);

  // ---------- sending ----------
  const key = (c) => c.k + ':' + c.id;
  function sentOk(tmp, id) { if (typeof id !== 'string' || !id) return; tmp.id = id; tmp.pending = false; tmp.local = true; }   // local = sent, the server's own copy has not come yet
  async function post(kind, body, media, secs) {
    const c = S.cv; if (!c) return;
    const r = c.reply; c.reply = null;
    const tmp = { id: 'tmp' + Date.now(), mine: true, pending: true, body: body || '', kind, media, secs, created_at: new Date().toISOString(), reply_to: r && r.id, reply_body: r && r.body, reply_kind: r && r.kind, reply_mine: r && r.mine, reply_name: r && r.name };
    if (media && !urls.has(media) && c.localUrl) urls.set(media, c.localUrl);
    if (Array.isArray(c.msgs)) c.msgs = c.msgs.concat(tmp); stick = true; render(true);
    try {
      const id = c.k === 'dm' ? await Cloud.dmPost(c.id, body, r && r.id, kind, media, secs) : await Cloud.groupPost(c.id, body, r && r.id, kind, media, secs); sentOk(tmp, id);
      haptic('light'); if (liveTopic) Live.say(liveTopic, 'sent', { uid: D.cloud.uid });
    } catch (e) {
      const m = String(e.message);
      if (Array.isArray(c.msgs)) c.msgs = c.msgs.filter((x) => x !== tmp);
      if (kind === 'text' && body && S.cv === c) { const i = document.getElementById('cvIn'); if (i && !i.value) { i.value = body; drafts[key(c)] = body; } if (r && !c.reply) c.reply = r; }   // not sent: the text comes back into the box
      toast(t(m.includes('too_many') ? 'tooManyTries' : m.includes('not_friend') ? 'dmNotFriend' : e.network ? 'netErr' : 'cloudErr')); render(true); return;
    }
    if (!tmp.local && Array.isArray(c.msgs)) c.msgs = c.msgs.filter((x) => x !== tmp);
    if (S.cv === c) { render(true); await pull(); }
  }
  function sendText() {
    const i = document.getElementById('cvIn'), v = (i && i.value || '').trim(); if (!v || !S.cv) return;
    i.value = ''; delete drafts[key(S.cv)]; toggleSend();
    if (S.cv.edit) return saveEdit(v);
    post('text', v);
  }
  // editing my own message (48 hours, like Telegram): the text goes back into the box, Send saves it
  function startEdit(id) { const c = S.cv, m = c && Array.isArray(c.msgs) && c.msgs.find((x) => x.id === id); if (!m) return;
    c.menu = null; c.reply = null; c.edit = { id, body: m.body, kind: m.kind }; render(true);
    const i = document.getElementById('cvIn'); if (i) { i.value = m.body || ''; toggleSend(); i.focus(); } }
  async function saveEdit(v) {
    const c = S.cv, E = c.edit; c.edit = null; const m = (c.msgs || []).find((x) => x.id === E.id);
    if (!m || v === m.body) { render(true); return; }
    const old = { body: m.body, edited_at: m.edited_at }; m.body = v; m.edited_at = new Date().toISOString(); render(true);
    try { if (c.k === 'dm') await Cloud.dmEdit(E.id, v); else await Cloud.groupEdit(E.id, v); haptic('light'); }
    catch (e) { Object.assign(m, old); render(true); toast(t(String(e.message).includes('not_allowed') ? 'editTooLate' : e.network ? 'netErr' : 'cloudErr')); }
  }
  const canEdit = (m) => m && m.mine && !m.pending && (m.kind === 'text' || m.kind === 'image') && Date.now() - new Date(m.created_at).getTime() < 48 * 36e5;
  // photos: square-ish downscale to 1280 px JPEG before upload (a few hundred KB)
  function pickImage() { const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.onchange = () => { if (f.files && f.files[0]) sendImage(f.files[0]); }; f.click(); }
  async function sendImage(file) {
    const c = S.cv; if (!c) return;
    try {
      const url = URL.createObjectURL(file), img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
      const z = Math.min(1, 1080 / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * z); cv.height = Math.round(img.height * z);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
      const blob = await new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.72));
      const i = document.getElementById('cvIn'), cap = (i && i.value || '').trim(); if (i) { i.value = ''; toggleSend(); }
      await sendMedia('image', blob, 'jpg', 'image/jpeg', cap, null);
    } catch (e) { toast(t(e.network ? 'netErr' : 'mediaErr')); }
  }
  // the bubble appears straight away from the phone's own copy; the upload and the message follow in the background
  async function sendMedia(kind, blob, ext, mime, body, secs) {
    const c = S.cv; if (!c) return;
    const r = c.reply; c.reply = null;
    const key = 'local-' + Date.now(), local = URL.createObjectURL(blob); urls.set(key, local);
    const tmp = { id: 'tmp' + Date.now(), mine: true, pending: true, body: body || '', kind, media: key, secs, created_at: new Date().toISOString(), reply_to: r && r.id, reply_body: r && r.body, reply_kind: r && r.kind, reply_mine: r && r.mine, reply_name: r && r.name };
    if (Array.isArray(c.msgs)) c.msgs = c.msgs.concat(tmp); stick = true; render(true);
    try {
      const path = await Cloud.uploadMedia(blob, ext, mime); urls.set(path, local);
      const id = c.k === 'dm' ? await Cloud.dmPost(c.id, body, r && r.id, kind, path, secs) : await Cloud.groupPost(c.id, body, r && r.id, kind, path, secs); sentOk(tmp, id);
      haptic('light'); if (liveTopic) Live.say(liveTopic, 'sent', { uid: D.cloud.uid });
    } catch (e) { toast(t(e.network ? 'netErr' : 'mediaErr')); }
    if (!tmp.local && Array.isArray(c.msgs)) c.msgs = c.msgs.filter((x) => x !== tmp);
    if (S.cv === c) { render(true); await pull(); }
  }
  // voice notes: tap the mic to record (up to 2 minutes), then send or throw away
  async function startRec() {
    if (!S.cv || rec) return;
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast(t('micNo')); return; }
    if (Sys) { try { const r = await Sys.requestMic(); if (r.mic !== 'granted') { S.cv.micAsk = true; render(true); return; } } catch (e) { /* older app: let the web view try */ } }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find((x) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(x)) || '';
      const mr = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined), chunks = [];
      mr.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      rec = { mr, chunks, stream, t0: Date.now(), type: mr.mimeType || type || 'audio/webm' };
      mr.start(250); S.cv.rec = true; haptic('light'); render(true);
      recTimer = setInterval(() => { const el = document.getElementById('recT'); const s = (Date.now() - rec.t0) / 1000; if (el) el.textContent = fmtSecs(s); if (s >= 120) stopRec(true); }, 250);
    } catch (e) { rec = null; if (S.cv) { S.cv.micAsk = true; render(true); } else toast(t('micNo')); }
  }
  async function stopRec(send) {
    if (!rec) return; const R = rec; rec = null; clearInterval(recTimer);
    const done = new Promise((res) => { R.mr.onstop = res; });
    try { R.mr.stop(); } catch (e) {} R.stream.getTracks().forEach((x) => x.stop());
    if (S.cv) { S.cv.rec = null; render(true); }
    if (!send) return; await done;
    const secs = (Date.now() - R.t0) / 1000; if (secs < 0.8) { toast(t('recShort')); return; }
    const mime = R.type.split(';')[0], ext = mime === 'audio/mp4' ? 'm4a' : mime === 'audio/ogg' ? 'ogg' : 'webm', blob = new Blob(R.chunks, { type: mime });
    await sendMedia('voice', blob, ext, mime, '', Math.min(300, secs));
  }
  async function play(id) {
    const m = (S.cv && Array.isArray(S.cv.msgs) ? S.cv.msgs : []).find((x) => x.id === id); if (!m || !m.media) return;
    if (audio && S.cvPlay === id) { if (audio.paused) audio.play(); else audio.pause(); render(true); return; }
    if (audio) audio.pause();
    try {
      const url = urls.get(m.media) || await Cloud.mediaUrl(m.media); urls.set(m.media, url);   // local copies are in urls already
      audio = new Audio(url); audio.playbackRate = S.cvRate || 1; S.cvPlay = id; wave(m);
      audio.ontimeupdate = () => { const el = document.getElementById('pl-' + id); { const D2 = isFinite(audio.duration) && audio.duration ? audio.duration : +m.secs || 1; if (el) [...el.children].forEach((b, i, L) => b.classList.toggle('on', i / L.length < audio.currentTime / D2)); } const tt = document.getElementById('pt-' + id); if (tt) tt.textContent = fmtSecs(audio.currentTime); };
      audio.onpause = () => { render(true); }; audio.onended = () => { render(true); const L = (S.cv && S.cv.msgs) || [], i = L.findIndex((x) => x.id === id), nx = L[i + 1]; if (nx && nx.kind === 'voice' && !nx.mine && !m.mine) play(nx.id); }; audio.onplay = () => render(true);
      await audio.play();
    } catch (e) { toast(t('mediaErr')); }
  }

  // ---------- view ----------
  const EMOJI = /^(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*\s*){1,3}$/u;
  function pollHtml(m) { const P = pollOf(m.body), V = (S.polls || {})[m.id] || [], tot = V.reduce((a, x) => a + +x.n, 0), my = V.find((x) => x.mine); if (!P) return esc(m.body);
    return `<div class="poll"><b dir="auto">${esc(P.q)}</b><small>${t('pollKind')}</small>${P.o.map((o, i) => { const n = +(V.find((x) => x.opt === i) || {}).n || 0, pc = tot ? Math.round(n / tot * 100) : 0, me = my && my.opt === i; return `<button data-a="cv-vote" data-v="${esc(m.id)}" data-o="${i}" aria-pressed="${!!me}" class="${me ? 'me' : ''}"><span class="pn">${my ? num(pc) + '%' : '<i></i>'}</span><span class="grow"><span dir="auto">${esc(o)}</span>${my ? `<u style="width:${Math.max(2, pc)}%"></u>` : ''}</span></button>`; }).join('')}<small>${tf('votesN', { n: num(tot) })}</small></div>`; }
  async function loadPolls(c) { const ids = (Array.isArray(c.msgs) ? c.msgs : []).filter((m) => m.kind === 'poll' && !m.pending).slice(-40).map((m) => m.id); if (!ids.length || c.k !== 'g') return;
    try { const r = await Cloud.pollsOf(ids), M = {}; (r || []).forEach((x) => { (M[x.msg_id] = M[x.msg_id] || []).push(x); }); if (JSON.stringify(M) !== JSON.stringify(S.polls || {})) { S.polls = M; if (S.cv === c) render(true); } } catch (e) { /* older server */ } }
  function vAtt() { const c = S.cv, A2 = c.att; if (!A2) return '';
    if (A2 === 'stk') return `<div class="tg-menu" data-a="cv-att-x"><div class="card" data-a="noop"><div class="stkg">${Object.keys(STK).map((k) => `<button data-a="cv-stk" data-v="${k}" aria-label="${t('stk_' + k)}">${sticker(k, 74)}</button>`).join('')}</div><button data-a="cv-att-x" style="justify-content:center">${t('close')}</button></div></div>`;
    if (A2 === 'poll') { const P = c.poll2 || (c.poll2 = { q: '', o: ['', ''] }); return `<div class="tg-menu" data-a="noop"><div class="card c-green" style="gap:10px;padding:20px"><b style="font-size:17px">${t('pollNew')}</b><input id="pq" class="txt" maxlength="200" placeholder="${t('pollQ')}" aria-label="${t('pollQ')}" value="${esc(P.q)}">${P.o.map((o, i) => `<input class="txt po" maxlength="80" placeholder="${tf('pollO', { n: num(i + 1) })}" aria-label="${tf('pollO', { n: num(i + 1) })}" value="${esc(o)}">`).join('')}
      ${P.o.length < 8 ? `<button data-a="cv-po-add">${ic('plus', 20)}${t('pollAdd')}</button>` : ''}<button class="btn" data-a="cv-po-send" style="justify-content:center;background:#34A853;color:#fff">${t('send')}</button><button data-a="cv-att-x" style="justify-content:center">${t('cancel')}</button></div></div>`; }
    if (A2 === 'act') { const L = D.acts.slice().sort((x, y) => y.ts - x.ts).slice(0, 20); return `<div class="tg-menu" data-a="cv-att-x"><div class="card" data-a="noop" style="max-height:70%;overflow-y:auto"><b style="padding:8px 12px">${t('attAct')}</b>${L.length ? L.map((a) => `<button data-a="cv-act" data-v="${esc(a.id)}">${ic(KINDS[a.kind].ic, 22)}<span>${t(a.kind)} · ${num(a.km, 1)} ${t('km')}<br><small style="font-weight:500;color:var(--mut)">${new Date(a.ts).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'short' })}</small></span></button>`).join('') : `<div class="mut" style="padding:12px">${t('noActs')}</div>`}</div></div>`; }
    return `<div class="tg-menu" data-a="cv-att-x"><div class="card" data-a="noop"><div class="attg">${[['cv-photo', 'image', 'photo', '#2F80ED'], ['cv-att-stk', 'sticker', 'sticker', '#E2873B'], ['cv-att-act', 'route', 'attAct', '#28603F']].concat(c.k === 'g' ? [['cv-att-poll', 'poll', 'poll', '#C96F4A']] : []).map(([a, i, l, b]) => `<button data-a="${a}"><span style="background:${b}">${ic(i, 26)}</span>${t(l)}</button>`).join('')}</div><button data-a="cv-att-x" style="justify-content:center">${t('close')}</button></div></div>`; }
  // the shape of a voice note, read from the sound itself the first time it is played or shown
  const waves = new Map();
  async function wave(m) { if (waves.has(m.id) || !m.media) return; waves.set(m.id, null);
    try { const u = urls.get(m.media) || await Cloud.mediaUrl(m.media); urls.set(m.media, u); const buf = await (await fetch(u)).arrayBuffer(), AC = window.OfflineAudioContext || window.webkitOfflineAudioContext, d = (await new AC(1, 8000, 8000).decodeAudioData(buf)).getChannelData(0), N = 34, k = Math.floor(d.length / N), W = [];
      for (let i = 0; i < N; i++) { let mx = 0; for (let j = 0; j < k; j += 7) mx = Math.max(mx, Math.abs(d[i * k + j])); W.push(mx); } const top = Math.max(0.02, ...W); waves.set(m.id, W.map((x) => Math.max(3, Math.round(x / top * 24)))); if (S.cv) render(true); } catch (e) { /* flat bars stay */ } }
  const TICK = { one: '<svg width="13" height="10" viewBox="0 0 13 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 5.4 4.6 8.4 11 1.6"/></svg>', two: '<svg width="17" height="10" viewBox="0 0 17 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.2 5.4 4.3 8.4 10.7 1.6M7.6 7.6 8.5 8.4 15 1.6"/></svg>' };
  const TAIL = '<svg class="tg-tail" viewBox="0 0 11 17" aria-hidden="true"><path d="M11 17H1.2C.2 17-.2 15.8.7 15.2 4.3 12.9 6 9.2 6 3V0h5z"/></svg>';
  const MINE = '#2F8F4E', dirOf = (x) => /^[^A-Za-z\u00C0-\u024F]*[\u0591-\u08FF]/.test(x || '') ? 'rtl' : /[A-Za-z\u00C0-\u024F]/.test(x || '') ? 'ltr' : document.documentElement.dir;
  const sameTurn = (a, b) => a && b && a.mine === b.mine && (S.cv.k !== 'g' || a.author === b.author) && dayKey(a.created_at) === dayKey(b.created_at) && Math.abs(new Date(b.created_at) - new Date(a.created_at)) < 10 * 6e4;
  // the quoted message: its writer's colour, name, one line, and a small picture when it was a photo
  function quoteIn(kind, body, id, name, col) { const q = (S.cv && Array.isArray(S.cv.msgs) ? S.cv.msgs : []).find((x) => x.id === id), pic = kind === 'image' && q && q.media;
    return `${pic ? `<img data-media="${esc(q.media)}" ${urls.get(q.media) ? `src="${urls.get(q.media)}"` : ''} alt="">` : ''}<span><b dir="auto">${esc(name)}</b><small dir="auto">${body == null && kind == null ? esc(t('msgDeleted')) : esc(kind === 'image' ? body || t('photo') : preview(kind, body)).replace(/\n/g, ' ')}</small></span>`; }
  const colBy = (mine, id) => mine ? MINE : colorOf(id);
  function bubble(m, prev, next) {
    const c = S.cv, g = c.k === 'g', first = !sameTurn(prev, m), last = !sameTurn(m, next);
    const name = g && !m.mine && first ? `<span class="tg-n" role="button" tabindex="0" data-a="cv-person" data-v="${esc(m.author)}" data-n="${esc(m.name)}" dir="auto" style="color:${colorOf(m.author)};cursor:pointer">${esc(m.name)}</span>` : '';
    const src = m.reply_to && (Array.isArray(c.msgs) ? c.msgs : []).find((x) => x.id === m.reply_to), qMine = src ? src.mine : m.reply_mine;
    const quote = m.reply_to ? `<span class="tg-q" dir="${dirOf(m.reply_kind === 'image' || m.reply_kind === 'voice' ? '' : noCard(m.reply_body))}" data-q="${esc(m.reply_to)}" style="--c:${colBy(qMine, g ? (src ? src.author : m.reply_name) : c.id)}">${quoteIn(m.reply_kind, m.reply_body, m.reply_to, qMine ? t('you') : g ? m.reply_name || '' : c.name)}</span>` : '';
    const tick = m.mine ? (m.pending ? ic('clock', 12) : !g && m.read ? `<span class="rd" role="img" aria-label="${t('seen')}">${TICK.two}</span>` : TICK.one) : '';
    const meta = `<span class="tg-m"><span dir="ltr">${m.edited_at ? `<i style="font-style:normal">${t('edited')}</i> ` : ''}${hhmm(m.created_at)}${tick}</span></span>`;
    const R = (c.reacts || {})[m.id], rx = R && R.length ? `<span class="tg-rx">${R.map((x) => `<button data-a="cv-react" data-v="${esc(m.id)}" data-e="${esc(x.emoji)}" class="${x.mine ? 'mine' : ''}" aria-label="${esc(x.emoji)} ${num(+x.n)}">${esc(x.emoji)}${+x.n > 1 ? ' ' + num(+x.n) : ''}</button>`).join('')}</span>` : '';
    const para = (html, end) => `<span class="tg-t" dir="auto">${html}${end || ''}</span>`;
    let content = '', cls = '';
    if (m.kind === 'image') { const u = urls.get(m.media); cls = ' med'; content = `<img class="tg-img" data-media="${esc(m.media)}" data-a="cv-view" data-v="${esc(m.id)}" ${u ? `src="${u}"` : ''} alt="${t('photo')}">${m.body ? para(linkify(m.body), meta) + rx : rx + meta}`; if (rx && !m.body) cls = ' med rxm'; }
    else if (m.kind === 'voice') { const on = S.cvPlay === m.id && audio && !audio.paused;
      content = `<span class="tg-v" dir="ltr"><button data-a="cv-play" data-v="${esc(m.id)}" aria-label="${t(on ? 'pause' : 'play')}">${ic(on ? 'pause' : 'play', 20)}</button><span class="tg-bars" id="pl-${esc(m.id)}" aria-hidden="true">${(waves.get(m.id) || Array(34).fill(4)).map((h) => `<i style="height:${h}px"></i>`).join('')}</span>${S.cvPlay === m.id ? `<button class="spd" data-a="cv-speed" aria-label="${t('voiceSpeed')}">${num(S.cvRate || 1, S.cvRate === 1.5 ? 1 : 0)}×</button>` : ''}</span><span class="tg-t" dir="ltr"><small id="pt-${esc(m.id)}" class="tg-dur">${fmtSecs(m.secs)}</small>${meta}</span>${rx}`; }
    else if (m.kind === 'poll') content = pollHtml(m) + rx + para('', meta);
    else if (m.kind === 'sticker') { cls = ' stkb'; content = sticker(m.body) + rx + meta; }
    else { const cd = cardOf(m.body), rest = cd ? noCard(m.body) : m.body, txt = cd ? (rest && rest !== cardText(cd) ? linkify(rest) : '') : linkify(m.body);
      content = (cd ? cardHtml(cd) : '') + (rx ? (txt ? para(txt) : '') + rx + para('', meta) : para(txt, meta)); }
    const big = m.kind === 'text' && !m.reply_to && EMOJI.test(m.body) ? ' bige' : '';
    const av = g && !m.mine ? (last ? `<button class="av" data-a="cv-person" data-v="${esc(m.author)}" data-n="${esc(m.name)}" aria-label="${esc(tf('openProfileOf', { n: m.name }))}">${face(m.author, m.name)}</button>` : '<span class="av"></span>') : '';
    return `<div class="tg-row${m.mine ? ' me' : ''}${m.pending || m.fresh ? ' pop' : ''}${first ? ' first' : ''}${last ? ' last' : ''}${big}" data-mid="${esc(m.id)}">${av}<div class="tg-b${cls}${c.menu === m.id ? ' sel' : ''}" dir="ltr" data-mid="${esc(m.id)}" tabindex="0" aria-label="${m.kind === 'sticker' ? t('sticker') + ': ' + (STK[m.body] ? t('stk_' + m.body) : '') : t('msgHoldHint')}">${name}${quote}${content}${last && !cls && !big ? TAIL : ''}</div></div>`;
  }
  // The rows of the thread: the last 60, older ones when somebody scrolls up. fillBox() touches only rows whose text changed (1.0.42).
  const ROWS = 60;
  function rowsOf(c) { const M = Array.isArray(c.msgs) ? c.msgs : [], L = []; let from = Math.max(0, M.length - (c.lim || ROWS));
    if (c.msgs == null) return [{ k: 'load', h: `<div class="tg-day">${t('loading')}</div>` }]; if (c.msgs === 'error') return [{ k: 'err', h: `<div class="tg-day">${t('cloudErr')}</div>` }];
    if (!M.length) return [{ k: 'none', h: `<div class="tg-day" style="margin:auto">${c.k === 'dm' ? tf('dmEmpty', { name: esc(c.name) }) : t('chatEmpty')}</div>` }];
    for (let i = from; i < M.length; i++) { const m = M[i], p = M[i - 1], d = dayKey(m.created_at); if (i === from || dayKey(p.created_at) !== d) L.push({ k: 'd' + d, h: `<div class="tg-day">${esc(dayLabel(m.created_at))}</div>` }); L.push({ k: m.id, h: bubble(m, p, M[i + 1]) }); } return L; }
  function fillBox(q) { const b = q.firstElementChild, L = rowsOf(S.cv), have = new Map(), tp = document.createElement('template'), want = new Set(L.map((r) => r.k)); [...b.children].forEach((e) => { if (e._k != null && want.has(e._k) && !have.has(e._k)) have.set(e._k, e); else e.remove(); });
    const make = (r) => { tp.innerHTML = r.h; const e = tp.content.firstElementChild; e._k = r.k; e._h = r.h; return e; }; let at = b.firstElementChild;
    L.forEach((r) => { let e = have.get(r.k); if (!e) e = make(r); else if (e._h !== r.h) { morph(e, make(r)); e._h = r.h; } if (e === at) at = at.nextElementSibling; else b.insertBefore(e, at); }); }
  function older(b) { const c = S.cv; if (!c || !Array.isArray(c.msgs) || (c.lim || ROWS) >= c.msgs.length) return false; c.lim = (c.lim || ROWS) + 80; fillBox(b); pics(b); fillCards(); return true; }
  function pics(b) { b.querySelectorAll('img[data-media]:not([src])').forEach((img) => { const p = img.dataset.media; if (p.startsWith('local-')) return;
      Cloud.mediaUrl(p).then((u) => { urls.set(p, u); img.src = u; }).catch(() => { img.alt = t('mediaErr'); }); }); }
  // 1.0.45 ("sometimes the chat goes and loads from the top"): the box counts from its END (column-reverse, scrollTop 0 = the newest message, negative = further up).
  // Older messages, pictures that arrive late, the keyboard or a box drawn anew can no longer throw anybody to the top. Somebody who reads further up keeps the message he is looking at.
  function held(b) { const T = b.getBoundingClientRect().top; for (const e of b.firstElementChild.children) { const r = e.getBoundingClientRect(); if (r.bottom > T + 4 && e.dataset.mid) return { id: e.dataset.mid, y: r.top - T }; } return null; }
  function hold(b, a) { const e = a && b.querySelector('.tg-row[data-mid="' + CSS.escape(a.id) + '"]'); if (!e) return; const d = e.getBoundingClientRect().top - b.getBoundingClientRect().top - a.y; if (Math.abs(d) >= 1) b.scrollTop += d; }
  function vChat() {
    const c = S.cv, M = Array.isArray(c.msgs) ? c.msgs : [];
    const R = c.reply, mm = c.menu && M.find((x) => x.id === c.menu), vm = c.view && M.find((x) => x.id === c.view);
    const canDel = mm && !mm.pending && (mm.mine || mm.can_delete);
    return `<div class="ov tg${c.k === 'g' ? ' g' : ''}" data-cv="${c.k}:${esc(c.id)}" role="dialog" aria-label="${esc(c.name)}">
     <div class="tg-h"><button class="tg-ic" data-a="cv-close" aria-label="${t('back')}">${ic('back', 22)}</button>
      <button class="who" data-a="cv-info">${c.k === 'g' ? avatar('', c.name, c.id) : avatar(c.avatar, c.name, c.id)}<span style="min-width:0"><b dir="auto">${esc(c.name || '…')}</b><small dir="auto" id="cvSub" style="${c.typing ? 'color:#34A853' : ''}">${esc(c.typing ? (c.k === 'g' ? tf('typingG', { n: c.typing }) : t('typing')) : (c.sub || (c.k === 'g' ? t('gInfoTap') : t('dmInfoTap'))))}</small></span></button>
      <button class="tg-ic" data-a="cv-search" aria-label="${t('searchChat')}">${ic('search', 22)}</button>
      <button class="tg-ic" data-a="cv-mute" aria-label="${t(muted(c.k, c.id) ? 'unmute' : 'mute')}" aria-pressed="${muted(c.k, c.id)}">${ic(muted(c.k, c.id) ? 'bellOff' : 'bell', 22)}</button></div>
     ${c.muteAsk ? `<div class="tg-menu" data-a="cv-mute-close" style="align-items:flex-start;padding-top:70px"><div class="card c-green" data-a="noop" style="border-radius:20px;margin:0 12px;width:auto;flex:1">${muted(c.k, c.id) ? `<button data-a="cv-mute-set" data-v="0">${ic('bell', 20)}${t('unmute')}</button>` : [[1, 'mute1h'], [8, 'mute8h'], [24, 'mute1d'], [-1, 'muteAlways']].map(([h, k]) => `<button data-a="cv-mute-set" data-v="${h}">${ic('bellOff', 20)}${t(k)}</button>`).join('')}<button data-a="cv-mute-close">${ic('x', 20)}${t('cancel')}</button></div></div>` : ''}
     ${c.search != null ? `<div class="tg-search"><input id="cvQ" type="search" value="${esc(c.search)}" placeholder="${t('searchChat')}" aria-label="${t('searchChat')}"><button class="tg-ic" data-a="cv-search-x" aria-label="${t('close')}">${ic('x', 20)}</button></div>
       ${c.search.trim().length > 1 ? `<div class="tg-found">${(() => { const q = c.search.trim(), F = M.filter((m) => m.kind === 'text' && seekIn(noCard(m.body), q)).slice(-30).reverse();
         return F.length ? F.map((m) => `<button data-a="cv-jump" data-v="${esc(m.id)}"><b>${esc(m.mine ? t('you') : (c.k === 'g' ? m.name : c.name))}</b><span dir="auto">${esc(noCard(m.body).slice(0, 90))}</span><small>${hhmm(m.created_at)}</small></button>`).join('') : `<div class="mut" style="padding:12px">${t('searchNone')}</div>`; })()}</div>` : ''}` : ''}
     ${c.pin ? `<button class="tg-pin" data-a="cv-jump" data-v="${esc(c.pin.id)}">${ic('tack', 18)}<span class="grow" style="min-width:0"><b>${t('pinnedMsg')}</b><span dir="auto">${esc(c.pin.body ? noCard(c.pin.body) : preview(c.pin.kind, ''))}</span></span></button>` : ''}
     <div class="tg-body" id="cvBox"><div class="tg-rows" id="cvRows"></div></div><button class="tg-end" id="cvEnd" data-a="cv-end" aria-label="${t('toEnd')}" hidden>${ic('toend', 22)}</button>
     <div class="tg-in"><div class="tg-pill">${c.edit ? `<div class="tg-reply">${ic('pencil', 20)}<div class="grow"><span><b>${t('editing')}</b><small dir="auto">${esc(c.edit.body || '')}</small></span></div><button class="tg-ic" data-a="cv-unedit" aria-label="${t('cancel')}">${ic('x', 18)}</button></div>` : ''}
     ${R ? `<div class="tg-reply">${ic('reply', 20)}<div class="grow" style="--c:${colBy(R.mine, c.k === 'g' ? R.author : c.id)}">${quoteIn(R.kind || 'text', R.body, R.id, R.mine ? t('you') : R.name || c.name)}</div><button class="tg-ic" data-a="cv-unreply" aria-label="${t('cancel')}">${ic('x', 18)}</button></div>` : ''}
     <div class="tg-line">${c.rec
       ? `<button class="tg-ic" data-a="cv-rec-cancel" aria-label="${t('del1')}">${ic('trash', 22)}</button><div class="tg-rec"><span class="dot"></span><span id="recT">0:00</span><span class="mut" style="font-weight:600">${t('recording')}</span></div>`
       : `<button class="tg-ic" id="cvStk" data-a="cv-att-stk" aria-label="${t('sticker')}">${ic('sticker', 24)}</button><textarea id="cvIn" rows="1" enterkeyhint="${touch() ? 'enter' : 'send'}" dir="auto" maxlength="1000" placeholder="${t('writeMessage')}" aria-label="${t('writeMessage')}"></textarea><button class="tg-ic" data-a="cv-att" aria-label="${t('attach')}">${ic('clip', 23)}</button>`}</div></div>
     ${c.rec ? `<button class="tg-ic go" data-a="cv-rec-send" aria-label="${t('send')}">${ic('send', 21)}</button>` : `<button class="tg-ic go" id="cvGo" data-a="cv-mic" aria-label="${t('recordVoice')}">${ic('mic', 22)}</button>`}</div>
     ${mm ? `<div class="tg-menu" data-a="cv-unmenu"><div class="card" data-a="noop">
        ${mm.pending ? '' : `<div class="tg-emo">${EMO.map((e) => `<button data-a="cv-react" data-v="${esc(mm.id)}" data-e="${e}" aria-label="${e}">${e}</button>`).join('')}</div>`}
        <button data-a="cv-reply" data-v="${esc(mm.id)}">${ic('reply', 20)}${t('reply')}</button>
        ${mm.mine && !mm.pending ? `<button data-a="cv-minfo" data-v="${esc(mm.id)}">${ic('eye', 20)}${t('msgInfo')}</button>` : ''}
        ${!mm.pending && (mm.kind === 'text' || mm.kind == null) ? `<button data-a="cv-fwd" data-v="${esc(mm.id)}">${ic('fwd', 20)}${t('forward')}</button>` : ''}
        ${!mm.pending ? `<button data-a="cv-pin" data-v="${esc(mm.id)}">${ic('tack', 20)}${t(c.pin && c.pin.id === mm.id ? 'unpin' : 'pin')}</button>` : ''}
        ${canEdit(mm) ? `<button data-a="cv-edit" data-v="${esc(mm.id)}">${ic('pencil', 20)}${t('edit')}</button>` : ''}
        ${mm.kind === 'text' || mm.kind == null ? `<button data-a="cv-copy" data-v="${esc(mm.id)}">${ic('copy', 20)}${t('copy')}</button>` : ''}
        ${canDel ? `<button data-a="cv-del" data-v="${esc(mm.id)}" style="color:#D93025">${ic('trash', 20)}${t(mm.mine && c.k === 'dm' ? 'delForAll' : 'del1')}</button>` : ''}
        ${!mm.mine && !mm.pending ? `<button data-a="cv-report" data-v="${esc(mm.id)}">${ic('flag', 20)}${t('reportBtn')}</button>` : ''}
        <button data-a="cv-unmenu">${ic('x', 20)}${t('cancel')}</button></div></div>` : ''}
     ${vAtt()}
     ${c.micAsk ? `<div class="tg-menu" data-a="cv-mic-close"><div class="card c-green" data-a="noop" style="padding:20px;gap:10px"><b style="font-size:17px">${ic('mic', 20)} ${t('micOffT')}</b><div class="mut">${t('micOffHint')}</div>
        <button class="btn" data-a="open-app-settings" style="justify-content:center;background:#34A853;color:#fff">${t('openSettings')}</button><button data-a="cv-mic-close" style="justify-content:center">${t('close')}</button></div></div>` : ''}
     ${c.info ? (() => { const im = M.find((x) => x.id === c.info.id), rows = c.info.rows, off = D.settings.readReceipts === false;
        return `<div class="tg-menu" data-a="cv-info-x"><div class="card" data-a="noop" style="padding:18px;gap:10px"><b style="font-size:17px">${ic('eye', 20)} ${t('msgInfo')}</b>
          ${im ? `<div class="tint" dir="auto" style="font-size:14px">${esc(preview(im.kind, im.body)).slice(0, 160)}</div><div class="mut" style="font-size:13px">${t('sentAt')} ${esc(new Date(im.created_at).toLocaleString(LOC(), { weekday: 'short', hour: '2-digit', minute: '2-digit' }))}</div>` : ''}
          ${off ? `<div class="mut">${t('rrOffInfo')}</div>` : rows == null ? `<div class="mut">${t('loading')}</div>` : rows === 'error' ? `<div class="mut">${t('cloudErr')}</div>`
            : rows.length ? `<div class="col" style="gap:0">${rows.map((r) => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line);gap:10px">${avatar('', r.name, r.user_id)}<b class="grow" dir="auto">${esc(r.name)}</b><span class="mut" style="font-size:13px">✓✓ ${esc(new Date(r.seen_at).toLocaleString(LOC(), { weekday: 'short', hour: '2-digit', minute: '2-digit' }))}</span></div>`).join('')}</div>`
            : `<div class="mut">${t(c.k === 'dm' ? 'notSeenYet' : 'nobodySeen')}</div>`}
          <button data-a="cv-info-x" style="justify-content:center">${t('close')}</button></div></div>`; })() : ''}
     ${vm ? `<div class="tg-view" data-a="cv-unview"><img src="${urls.get(vm.media) || ''}" alt="${t('photo')}"></div>` : ''}
    </div>`;
  }
  // after each render: keep the thread at the bottom, fetch pictures, restore the send/mic button
  function after() {
    const b = document.getElementById('cvBox'); if (!b) return; const was = held(b); fillBox(b); if (stick) b.scrollTop = 0; else hold(b, was); b._a = held(b); fillCards();
    const endB = () => { const e = document.getElementById('cvEnd'); if (e) e.hidden = -b.scrollTop < 260; }; endB();
    b.onscroll = () => { if (b._t) return; b._t = 1; requestAnimationFrame(() => { b._t = 0; stick = -b.scrollTop < 80; b._a = held(b); endB(); if (b.scrollHeight + b.scrollTop - b.clientHeight < 700) older(b); }); };
    if (!b._ro && window.ResizeObserver) { b._ro = new ResizeObserver(() => { if (!b.isConnected) { b._ro.disconnect(); return; } if (stick) b.scrollTop = 0; else hold(b, b._a); }); b._ro.observe(b.firstElementChild); }
    pics(b);
    const i = document.getElementById('cvIn'); if (i && !i.dataset.on) { i.dataset.on = '1'; if (!i.value && !S.cv.edit && drafts[key(S.cv)]) i.value = drafts[key(S.cv)]; }
    // a tap on the button must not take the focus from the text box: the keyboard would close
    const g = document.getElementById('cvGo'); if (g) g.onmousedown = (e) => { if (g.dataset.a === 'cv-send') e.preventDefault(); };
    toggleSend(); swipe(b);
  }
  function toggleSend() { const i = document.getElementById('cvIn'), g = document.getElementById('cvGo'); if (!i || !g) return;
    const has = !!i.value.trim() || !!(S.cv && S.cv.edit), a = has ? 'cv-send' : 'cv-mic'; if (g.dataset.a !== a || !g.dataset.on) { g.dataset.on = '1'; g.dataset.a = a; g.setAttribute('aria-label', t(has ? 'send' : 'recordVoice')); g.innerHTML = ic(has ? 'send' : 'mic', has ? 21 : 22); }
    const sig = i.value + '|' + i.clientWidth; if (i._sig === sig) return; i._sig = sig; i.style.height = 'auto'; i.style.height = Math.min(132, i.scrollHeight) + 'px'; }
  // swipe a message sideways to reply (like Telegram)
  // His wish of 2026-12-27: reactions come when a message is held, not at a touch. Two quick taps are still a heart. The finger that opened the menu must not press something in it when it leaves.
  let tapId = '', tapAt = 0, holdOn = false, holdUp = 0;
  document.addEventListener('touchend', () => { if (holdOn) { holdOn = false; holdUp = Date.now(); } }, true); document.addEventListener('touchcancel', () => { holdOn = false; }, true);
  document.addEventListener('click', (e) => { if (Date.now() - holdUp < 350 && S.cv && S.cv.menu) { holdUp = 0; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  const heart = (id) => { A['cv-react']({ dataset: { v: id, e: '❤️' } }); const b2 = document.querySelector('#cvBox .tg-b[data-mid="' + CSS.escape(id) + '"]'); if (b2) b2.classList.add('beat'); };
  // To the left = answer (1.0.41, his wish of 2026-12-26: like Telegram). The first centimetre decides: sideways the message follows the finger and the page stays, up or down the page scrolls.
  // The state lives outside, so a drawing in the background cannot lose a finger that is on its way.
  const SW = { x0: null, y0: 0, row: null, dx: 0, dir: '', hit: false, hold: null }, SW_GO = 52, SWB = new WeakSet();
  function swOff(answer) { clearTimeout(SW.hold); SW.hold = null; const r = SW.row, go = answer && SW.dir === 'x' && SW.hit; if (r) { r.style.transition = ''; r.style.transform = ''; r.classList.remove('pull'); } SW.x0 = null; SW.row = null; SW.dx = 0; SW.dir = ''; SW.hit = false; if (go) setReply(r.dataset.mid); }
  function swipe(box) {
    const menuFor = (id) => { if (!S.cv || !id) return; haptic('medium'); S.cv.menu = id; render(true); };
    if (SWB.has(box)) return; SWB.add(box); const on = (t, f) => box.addEventListener(t, f, { passive: t !== 'touchmove' });
    on('touchstart', (e) => { swOff(false); const row = e.touches.length === 1 && e.target.closest('.tg-row'); if (!row || !row.dataset.mid) return; SW.row = row; SW.x0 = e.touches[0].clientX; SW.y0 = e.touches[0].clientY;
      SW.hold = setTimeout(() => { swOff(false); holdOn = true; menuFor(row.dataset.mid); }, 420); });
    box.onclick = (e) => { const q = e.target.closest('.tg-q[data-q]'); if (q) { jump(q.dataset.q); return; }
      if (e.target.closest('[data-a], a, img')) return; const b2 = e.target.closest('.tg-b'); if (!b2 || !S.cv) return; const m = (S.cv.msgs || []).find((x) => x.id === b2.dataset.mid);
      if (!m || m.pending) return; const now = Date.now();
      if (tapId === m.id && now - tapAt < 320) { tapAt = 0; heart(m.id); } else { tapId = m.id; tapAt = now; } };
    box.oncontextmenu = (e) => { const r2 = e.target.closest('.tg-row'); if (r2) { e.preventDefault(); if (S.cv && S.cv.menu !== r2.dataset.mid) menuFor(r2.dataset.mid); } };   // mouse: right click; phones: long press
    box.onkeydown = (e) => { const b2 = e.target.closest && e.target.closest('.tg-b'); if (b2 && (e.key === 'Enter' || e.key === ' ' || e.key === 'ContextMenu')) { e.preventDefault(); menuFor(b2.dataset.mid); } };
    on('touchmove', (e) => { if (SW.x0 == null || !SW.row) return; if (e.touches.length > 1) return swOff(false); const mx = e.touches[0].clientX - SW.x0, my = e.touches[0].clientY - SW.y0;
      if (!SW.dir) { if (Math.hypot(mx, my) < 9) return; clearTimeout(SW.hold); SW.hold = null; if (mx < 0 && -mx > Math.abs(my)) SW.dir = 'x'; else return swOff(false); }
      if (e.cancelable) e.preventDefault(); e.stopPropagation(); const d = Math.max(0, -mx - 9); SW.dx = d < SW_GO ? d : SW_GO + (d - SW_GO) * 0.25; const hit = d >= SW_GO; if (hit && !SW.hit) haptic('light'); SW.hit = hit;
      SW.row.style.transition = 'none'; SW.row.style.transform = `translateX(${-Math.min(72, SW.dx)}px)`; SW.row.classList.toggle('pull', d > 22); });
    // a quick pull can end before the phone has told every step: where the finger leaves counts
    on('touchend', (e) => { const q = e.changedTouches && e.changedTouches[0]; if (q && SW.row && SW.x0 != null) { const mx = q.clientX - SW.x0, my = Math.abs(q.clientY - SW.y0); if (!SW.dir && mx < -SW_GO && -mx > my) SW.dir = 'x'; if (SW.dir === 'x') { const h = -mx - 9 >= SW_GO; if (h && !SW.hit) haptic('light'); SW.hit = h; } } swOff(true); }); on('touchcancel', () => swOff(false));
  }
  function setReply(id) { const c = S.cv; const m = c && Array.isArray(c.msgs) && c.msgs.find((x) => x.id === id); if (!m || m.pending) return;
    c.reply = { id: m.id, body: m.body, kind: m.kind, mine: m.mine, author: m.author, name: c.k === 'g' ? m.name : c.name }; c.menu = null; render(true); const i = document.getElementById('cvIn'); if (i) i.focus({ preventScroll: true }); }

  // ---------- chats list (Together → Chats) ----------
  function vChats(top, note, only) {
    if (!Cloud.enabled) return `<div class="card mut">${t('liveSoon')}</div>`;
    const Dm = Array.isArray(S.dmchats) ? S.dmchats : [], G = Array.isArray(S.gchats) ? S.gchats : [], q = (S.chatQ || '').trim();
    const rows = Dm.map((x) => ({ k: 'dm', id: x.other, name: x.name, av: x.avatar, at: x.last_at, line: (x.last_mine ? t('you') + ': ' : '') + preview(x.last_kind, x.last_body), mine: x.last_mine, read: x.last_read, un: +x.unread || 0, sub: x.handle ? '@' + x.handle : '' }))
      .concat(G.map((x) => ({ k: 'g', id: x.id, name: x.name, at: x.last_at, line: x.last_body != null || x.last_kind ? (x.last_mine ? t('you') : x.last_name) + ': ' + preview(x.last_kind, x.last_body) : tf('nMembers', { n: num(+x.members) }), mine: false, un: +x.unread || 0, sub: tf('nMembers', { n: num(+x.members) }) })))
      .filter((r) => (!only || r.k === only) && (!q || seekIn(r.name, q))).sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
    return `<div class="card col tg-list" style="gap:0;padding:10px 10px 4px">
      <input id="chatQ" class="txt" style="margin-bottom:6px" placeholder="${t('searchChats')}" aria-label="${t('searchChats')}" value="${esc(S.chatQ || '')}">
      ${top || ''}${note || ''}
      ${(only === 'g' ? S.gchats : S.dmchats) == null ? `<div role="status" aria-label="${t('loading')}"><div class="skel"></div><div class="skel"></div></div>` : (only === 'g' ? S.gchats : S.dmchats) === 'error' ? `<div class="mut" style="padding:12px">${t('cloudErr')}</div><button class="btn sm soft" data-a="chats-again">${t('cofRetry')}</button>` : rows.length ? rows.map((r) => `<div class="r" data-a="cv-open" data-k="${r.k}" data-v="${esc(r.id)}" data-n="${esc(r.name)}" data-s="${esc(r.sub)}" role="button" tabindex="0">
        ${r.k === 'g' ? `<div class="tg-av lg" style="background:${colorOf(r.id)}">${ic('users', 24)}</div>` : avatar(r.av, r.name, r.id, 'lg')}
        <div class="mid"><div class="top"><b>${esc(r.name)}${muted(r.k, r.id) ? ` <span style="color:var(--mut)" aria-label="${t('muted')}">${ic('bellOff', 14)}</span>` : ''}</b><small>${r.mine && r.k === 'dm' ? `<span style="color:#34A853">${r.read ? '✓✓' : '✓'}</span> ` : ''}${esc(listTime(r.at))}</small></div>
         <div class="bot"><span dir="auto">${esc(r.line)}</span>${r.k === 'g' && r.un && (Array.isArray(S.notifs) ? S.notifs : []).some((n) => n.type === 'mention_g' && n.ref === r.id && !n.read) ? '<b class="un at2" aria-hidden="true">@</b>' : ''}${r.un ? `<b class="un" style="${muted(r.k, r.id) ? 'background:#9AA5B1' : ''}">${num(r.un)}</b>` : ''}</div></div></div>`).join('') : `<p class="mut" style="padding:12px;margin:0">${t(only === 'g' ? 'ckGNone' : 'chatsNone')}</p>`}
      <button class="tg-fab" data-a="cv-new" aria-label="${t('newChat')}">${ic('pencil', 24)}</button></div>
      ${S.cvNew ? vNew() : ''}`;
  }
  // new chat: pick a friend, make a group, or join one with its code/link
  function vNew() {
    const F = Array.isArray(S.friends) ? S.friends : [];
    return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end" data-a="cv-new-close"><div class="card col c-green" data-a="noop" style="border-radius:28px 28px 0 0;padding:20px;gap:8px;max-height:85%;overflow-y:auto">
      <h3>${t('newChat')}</h3>
      <button class="btn soft" data-a="cv-new-find">${ic('search', 18)}${t('socFind')}</button>
      <button class="btn soft" data-a="cv-new-group">${ic('users', 18)}${t('groupNew')}</button>
      <b style="margin-top:6px">${t('gJoinCodeT')}</b>
      <div class="row"><input id="gCode" class="txt grow" dir="ltr" maxlength="200" autocapitalize="characters" placeholder="${t('gCodeHint')}" aria-label="${t('gCodeHint')}"><button class="btn" data-a="g-code-look">${t('joinG')}</button></div>
      <b style="margin-top:6px">${t('myFriends')}</b>
      ${F.length ? F.map((f) => `<div class="row" data-a="cv-open" data-k="dm" data-v="${esc(f.user_id)}" data-n="${esc(f.name)}" data-s="${esc(f.handle ? '@' + f.handle : '')}" role="button" tabindex="0" style="padding:6px 0;cursor:pointer;gap:12px">${avatar(f.avatar, f.name, f.user_id)}<b class="grow">${esc(f.name)}</b></div>`).join('') : `<div class="mut">${t('noFriends')}</div>`}
     </div></div>`;
  }

  // ---------- share: first into a Breath chat (Android's own share list doesn't show Breath), then other apps ----------
  async function share(text, card) { S.shareTxt = text; S.shareCard = card || null; S.shareSent = {}; render(true); if (!Array.isArray(S.dmchats)) await loadChats(); render(true); }
  function vShare() {
    const rows = (Array.isArray(S.dmchats) ? S.dmchats : []).map((x) => ({ k: 'dm', id: x.other, name: x.name, av: x.avatar }))
      .concat((Array.isArray(S.gchats) ? S.gchats : []).map((x) => ({ k: 'g', id: x.id, name: x.name })))
      .concat((Array.isArray(S.friends) ? S.friends : []).filter((f) => !(S.dmchats || []).some((d) => d.other === f.user_id)).map((f) => ({ k: 'dm', id: f.user_id, name: f.name, av: f.avatar })));
    return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end" data-a="shr-close"><div class="card col c-green" data-a="noop" style="border-radius:28px 28px 0 0;padding:18px;gap:8px;max-height:80%">
      <h3>${ic('share', 20)} ${t('shareTo')}</h3>${S.shareCard ? `<div style="max-width:300px">${cardHtml(S.shareCard)}</div>` : `<div class="tint mut" dir="auto" style="font-size:13px;overflow-wrap:anywhere">${esc(S.shareTxt)}</div>`}
      <b style="margin-top:4px">${t('shareInBreath')}</b>
      <div class="col tg-list" style="gap:0;overflow-y:auto;min-height:60px">${rows.length ? rows.map((r) => `<div class="r" data-a="shr-send" data-k="${r.k}" data-v="${esc(r.id)}" role="button" tabindex="0">
        ${r.k === 'g' ? `<div class="tg-av" style="background:${colorOf(r.id)}">${ic('users', 20)}</div>` : avatar(r.av, r.name, r.id)}<b class="grow" dir="auto">${esc(r.name)}</b>${S.shareSent[r.k + r.id] ? `<span class="pill c-green">${ic('check', 14)}${t('sentOk')}</span>` : ic('send', 18)}</div>`).join('') : `<div class="mut">${t('chatsNone')}</div>`}</div>
      <button class="btn soft" data-a="shr-other">${ic('share', 18)}${t('shareOther')}</button><button class="btn line" data-a="shr-close">${t('close')}</button></div></div>`;
  }

  // ---------- actions ----------
  const keepPoll = () => { const P = S.cv && S.cv.poll2, q = document.getElementById('pq'); if (P && q) { P.q = q.value; P.o = [...document.querySelectorAll('.po')].map((x) => x.value); } return P; };
  const att = (v) => { if (S.cv) { S.cv.att = v; render(true); } };
  Object.assign(A, {
    'cv-att': () => att('menu'), 'cv-att-x': () => att(null),
    'cv-att-stk': () => att('stk'),
    'cv-att-poll': () => att('poll'),
    'cv-att-act': () => att('act'),
    'cv-stk': (el) => { S.cv.att = null; post('sticker', el.dataset.v); },
    'cv-act': (el) => { const a = D.acts.find((x) => x.id === el.dataset.v); S.cv.att = null; if (!a) return; const c = { t: 'act', k: a.kind, km: +(+a.km).toFixed(2), s: Math.round(a.secs || 0), c: +(+(a.co2 || 0)).toFixed(2), d: a.ts }; post('text', cardText(c) + '\n' + window.BreathApp.cardTag(c)); },
    'cv-po-add': () => { const P = keepPoll(); if (P && P.o.length < 8) P.o.push(''); render(true); },
    'cv-po-send': () => { const P = keepPoll(), o = P.o.map((x) => x.trim()).filter(Boolean); if (!P.q.trim() || o.length < 2) { toast(t('pollNeed')); return; } S.cv.att = null; S.cv.poll2 = null; post('poll', JSON.stringify({ q: P.q.trim(), o })); },
    'cv-vote': async (el) => { const id = el.dataset.v, o = +el.dataset.o, V = ((S.polls || {})[id] || []).map((x) => Object.assign({}, x)), my = V.find((x) => x.mine), off = my && my.opt === o; if (my) { my.n = +my.n - 1; my.mine = false; } if (!off) { const h = V.find((x) => x.opt === o); if (h) { h.n = +h.n + 1; h.mine = true; } else V.push({ msg_id: id, opt: o, n: 1, mine: true }); }
      S.polls = Object.assign({}, S.polls, { [id]: V.filter((x) => +x.n > 0) }); haptic('light'); render(true); try { await Cloud.pollVote(id, off ? null : o); } catch (e) { toast(t('cloudErr')); loadPolls(S.cv || {}); } },
    'cv-speed': () => { const r = S.cvRate || 1; S.cvRate = r === 1 ? 1.5 : r === 1.5 ? 2 : 1; if (audio) audio.playbackRate = S.cvRate; render(true); },
    'cv-end': () => { const b = document.getElementById('cvBox'); if (b) b.scrollTo({ top: 0, behavior: 'smooth' }); },
    'cv-open': (el) => { S.cvNew = false; const k = el.dataset.k === 'g' ? 'g' : 'dm', x = k === 'dm' ? (Array.isArray(S.dmchats) ? S.dmchats : []).find((d) => d.other === el.dataset.v) || (Array.isArray(S.friends) ? S.friends : []).find((f) => f.user_id === el.dataset.v) : null;
      open(k, el.dataset.v, el.dataset.n, { sub: el.dataset.s || '', avatar: x && x.avatar }); },
    'cv-close': () => close(),
    'cv-person': (el) => { close(); openPerson(el.dataset.v, el.dataset.n); },
    'shr-close': () => { S.shareTxt = null; S.shareCard = null; S.shareOut = null; render(true); },
    'shr-other': () => { const x = S.shareTxt, out = S.shareOut, cd = S.shareCard; S.shareTxt = null; S.shareCard = null; S.shareOut = null; render(true); if (out) out(); else shareText(cd ? cardText(cd) : x); },
    'cv-card-ch': () => { close(); A.nav({ dataset: { v: 'together' } }); A['tog-tab']({ dataset: { v: 'ranks' } }); },
    'shr-send': async (el) => { const k = el.dataset.k, id = el.dataset.v, key = k + id; if (S.shareSent[key]) return;
      try { if (k === 'dm') await Cloud.dmPost(id, S.shareTxt); else await Cloud.groupPost(id, S.shareTxt); S.shareSent[key] = true; haptic('light'); render(true); }
      catch (e) { toast(t(e.network ? 'netErr' : 'cloudErr')); } },
    'cv-mute': () => { if (S.cv) { S.cv.muteAsk = true; render(true); } },
    'cv-mute-close': () => { if (S.cv) { S.cv.muteAsk = false; render(true); } },
    'cv-mute-set': async (el) => { const c = S.cv; c.muteAsk = false; await setMute(c.k, c.id, +el.dataset.v); render(true); },
    'cv-link': (el) => { const u = el.dataset.v || ''; if (/^https:\/\/(www\.)?decelio\.com\/join/.test(u) && /[?&]c=/.test(u)) { close(); onLink(u); return; } openLink(u); },
    'cv-mic-close': () => { if (S.cv) { S.cv.micAsk = false; render(true); } },
    'cv-info': () => { const c = S.cv; if (!c) return; if (c.k === 'dm') { close(); openPerson(c.id, c.name); } else { close(); S.group = c.id; S.gTab = 'members'; S.gMembers = null; render(true); loadGroupTab(); } },
    'cv-send': () => sendText(),
    'cv-photo': () => { if (S.cv) S.cv.att = null; render(true); pickImage(); },
    'cv-mic': () => startRec(),
    'cv-rec-send': () => stopRec(true),
    'cv-rec-cancel': () => stopRec(false),
    'cv-play': (el) => play(el.dataset.v),
    'cv-menu': (el) => { if (!S.cv) return; S.cv.menu = el.dataset.v; render(true); },
    'cv-unmenu': () => { if (S.cv) { S.cv.menu = null; render(true); } },
    'cv-minfo': (el) => openInfo(el.dataset.v),
    'cv-info-x': () => { if (S.cv) { S.cv.info = null; render(true); } },
    'cv-react': async (el) => { const c = S.cv; if (!c) return; const id = el.dataset.v, e = el.dataset.e, cur = ((c.reacts || {})[id] || []).find((x) => x.mine), off = cur && cur.emoji === e;
      c.menu = null; c.reacts = Object.assign({}, c.reacts); let L = (c.reacts[id] || []).map((x) => Object.assign({}, x));
      if (cur) { L = L.map((x) => x.emoji === cur.emoji ? Object.assign(x, { n: +x.n - 1, mine: false }) : x).filter((x) => +x.n > 0); }
      if (!off) { const h = L.find((x) => x.emoji === e); if (h) { h.n = +h.n + 1; h.mine = true; } else L.push({ msg_id: id, emoji: e, n: 1, mine: true }); }
      c.reacts[id] = L; haptic('light'); render(true);
      try { await Cloud.react(c.k === 'dm' ? 'dm' : 'g', id, off ? null : e); } catch (er) { toast(t('cloudErr')); loadReacts(c); } },
    'cv-fwd': (el) => { const c = S.cv; const m = c && (c.msgs || []).find((x) => x.id === el.dataset.v); if (!m) return; c.menu = null;
      const who = m.mine ? (D.profile.name || t('you')) : (c.k === 'g' ? m.name : c.name), cd = cardOf(m.body);
      close(); share('↪ ' + tf('fwdFrom', { n: who }) + '\n' + m.body, cd || null); },
    'cv-pin': async (el) => { const c = S.cv; if (!c) return; const id = el.dataset.v, un = c.pin && c.pin.id === id; c.menu = null; render(true);
      try { await (c.k === 'g' ? Cloud.groupPin : Cloud.dmPin)(c.id, un ? null : id); const m = (c.msgs || []).find((x) => x.id === id); c.pin = un ? null : { id, body: m && m.body, kind: m && m.kind }; toast(t(un ? 'unpinned' : c.k === 'g' ? 'pinned' : 'pinnedDm')); render(true); }
      catch (e) { toast(t(String(e.message).includes('not_admin') ? 'pinAdmin' : e.network ? 'netErr' : e.status === 404 ? 'serverOldHint' : 'cloudErr')); } },
    'cv-search': () => { if (!S.cv) return; S.cv.search = S.cv.search == null ? '' : null; render(true); const q = document.getElementById('cvQ'); if (q) q.focus(); },
    'cv-search-x': () => { if (S.cv) { S.cv.search = null; render(true); } },
    'cv-jump': (el) => { const id = el.dataset.v; if (S.cv && S.cv.search != null) { S.cv.search = null; render(true); } setTimeout(() => jump(id), 60); },
    'cv-reply': (el) => setReply(el.dataset.v),
    'cv-edit': (el) => startEdit(el.dataset.v),
    'cv-unedit': () => { if (S.cv) { S.cv.edit = null; render(true); const i = document.getElementById('cvIn'); if (i) { i.value = ''; toggleSend(); } } },
    'cv-unreply': () => { if (S.cv) { S.cv.reply = null; render(true); } },
    'cv-copy': async (el) => { const m = (S.cv.msgs || []).find((x) => x.id === el.dataset.v); S.cv.menu = null; render(true);
      try { await navigator.clipboard.writeText(m ? m.body : ''); toast(t('copied')); } catch (e) { toast(t('cloudErr')); } },
    'cv-del': async (el) => { const c = S.cv, id = el.dataset.v; c.menu = null;
      try { if (c.k === 'dm') await Cloud.dmDelete(id); else await Cloud.messageDelete(id); c.msgs = (c.msgs || []).filter((m) => m.id !== id); if (c.pin && c.pin.id === id) c.pin = null; render(true); } catch (e) { toast(t('cloudErr')); render(true); } },
    'cv-report': async (el) => { const c = S.cv, id = el.dataset.v; c.menu = null;
      try { await Cloud.reportContent(c.k === 'dm' ? 'dm' : 'message', id, 'user'); if (c.k === 'dm') c.msgs = (c.msgs || []).filter((m) => m.id !== id); toast(t('msgReported')); } catch (e) { toast(t('cloudErr')); } render(true); },
    'cv-view': (el) => { if (!S.cv) return; S.cv.menu = null; S.cv.view = el.dataset.v; render(true); },
    'cv-unview': () => { if (S.cv) { S.cv.view = null; render(true); } },
    'cv-new': () => { S.cvNew = true; render(true); },
    'cv-new-close': () => { S.cvNew = false; render(true); },
    'cv-new-find': () => { S.cvNew = false; A['tog-tab']({ dataset: { v: 'people' } }); },
    'cv-new-group': () => { S.cvNew = false; S.togTab = 'groups'; S.gNew = true; render(true); loadGroups(); }
  });
  // typing toggles mic/send without a full redraw; Enter sends (Shift+Enter = new line); search filters the list
  document.addEventListener('input', (e) => { if (e.target && e.target.id === 'cvQ' && S.cv) { S.cv.search = e.target.value; clearTimeout(S.cv.qT); S.cv.qT = setTimeout(() => render(true), 180); return; }
    if (e.target && e.target.id === 'cvIn') { if (S.cv && !S.cv.edit) drafts[key(S.cv)] = e.target.value; toggleSend(); saidTyping(); }
    if (e.target && e.target.id === 'chatQ') { S.chatQ = e.target.value; const pos = e.target.selectionStart; render(true); const q = document.getElementById('chatQ'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (er) {} } } });
  document.addEventListener('keydown', (e) => { if (e.target && e.target.id === 'cvIn' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && !touch()) { e.preventDefault(); sendText(); } });

  return { open, close, pull, load, vChat, after, vChats, loadChats, unreadTotal, colorOf, avatar, preview, share, vShare, isMuted: muted, setMute };
})();
}
