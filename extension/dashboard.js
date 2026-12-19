"use strict";
const $ = id => document.getElementById(id), main = $("main");
let lastRows = [], repaint = null;
// Redraws the rigs after a change of style.
function restyle() { wallId = null; redrawBoard?.(); if (repaint) repaint(); else if (document.getElementById("idle")) $("hero").append(idle()); }
let applyRigs = null, setBalance = () => {}, logCache = {}, seenAt = {};
let S, acct, seq = 0, sort = { k: "worker", dir: 1 }, search = "", sampling = false, failed = false;
const fans = new Map(); let wallId = null;
// ---- Money animation: every 30 seconds each running rig shows what it earned in those 30 seconds, worked out second by
// second from its own pay per day. Only time the rig is running and Rig Stats is open counts: a gap longer than GAP
// (the PC was asleep or the app was closed) isn't filled in. Rigs start at different moments so they don't all go off together.
// Kryptex's pay per day is an estimate, so it is checked against the real balance: once 6 hours of balance readings
// show how much actually came in, every amount is scaled by actual / estimated (kept between 50% and 120%).
const Earn = (() => {
  const EVERY = 30000, GAP = 5 * 60000, acc = new Map(), KEY = "earnCheck";
  let log = {}; const factors = {};
  try { const o = JSON.parse(localStorage.getItem(KEY) || "{}"); if (o && typeof o === "object") log = o; } catch { /* starts empty */ }
  function work(id) {
    const list = Array.isArray(log[id]) ? log[id] : []; let real = 0, est = 0, covered = 0;
    for (let i = 1; i < list.length; i++) {
      const [t0, b0, p0, r0] = list[i - 1], [t1, b1, p1, r1] = list[i], dt = t1 - t0;
      if (dt <= 0 || dt > 20 * 60000 || b1 < b0) continue; // A long gap, or a payout: skip that stretch.
      real += (b1 - b0) * (p0 + p1) / 2; est += (r0 + r1) / 2 * dt / 864e5; covered += dt;
    }
    return covered >= 6 * 3600000 && est > 0 ? Math.min(1.2, Math.max(.5, real / est)) : 1;
  }
  // b: the balance as read from Kryptex ({ btc, fiat }). Called each time it is read.
  function balance(id, b) {
    const btc = num(b?.btc), fiat = amount(b?.fiat), now = Date.now();
    let rate = 0; for (const f of fans.values()) if (f.row && isOnline(f.row, S.offlineMinutes)) rate += num(f.row.daily) || 0;
    if (btc === null || !(btc > 0) || !(fiat > 0) || !(rate > 0)) { factors[id] = work(id); return; }
    const list = (Array.isArray(log[id]) ? log[id] : []).filter(x => now - x[0] < 26 * 3600000);
    if (!list.length || now - list[list.length - 1][0] >= 60000) list.push([now, btc, fiat / btc, rate]);
    log[id] = list; factors[id] = work(id);
    try { localStorage.setItem(KEY, JSON.stringify(log)); } catch { /* not kept this time */ }
  }
  // Amounts too small to show (they'd read +0.00¢) aren't shown: they keep adding up until the next 30 seconds.
  const shown = v => fmt.sign === "$" ? v * 100 >= .005 : v >= .00005;
  const words = v => fmt.sign === "$" ? `+${(v * 100).toFixed(v * 100 >= 10 ? 1 : 2)}¢` : `+${fmt.sign}${v < .01 ? v.toFixed(4) : v.toFixed(2)}`;
  const amount = t => { t = String(t || "").replace(/[^\d.,]/g, ""); t = /,\d{1,2}$/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, ""); return num(t); };
  // Spread over the 30 seconds by name, so the same rig always pops at the same moment.
  const phase = k => { let h = 2166136261; for (const c of String(k)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % EVERY; };
  const next = (now, ph) => { const t = now - (now % EVERY) + ph; return t > now ? t : t + EVERY; };
  // If several rigs are due in the same second, they go off one after another instead of all at once.
  let pops = [];
  function tick() {
    pops = [];
    let factor = 1; for (const id of Object.keys(factors)) if (String(wallId).startsWith(id)) factor = factors[id];
    const now = Date.now(), seen = document.visibilityState === "visible" && $("wall")?.offsetParent !== null;
    for (const [k, f] of fans) {
      const r = f.row, id = wallId + "|" + k, rate = r && S.showEarnings && isOnline(r, S.offlineMinutes) ? num(r.daily) : null;
      // Each rig keeps its own moment in every 30 seconds, worked out from its name, so rigs never end up popping
      // together, not even after Windows has slowed the app down while it was in the background.
      let x = acc.get(id); if (!x) acc.set(id, x = { v: 0, t: now, ph: phase(k), due: 0 }); if (!x.due) x.due = next(now, x.ph);
      if (rate === null || rate <= 0 || now - x.t > GAP || now < x.t) { x.t = now; x.v = 0; x.due = next(now, x.ph); continue; }
      x.v += rate * factor * (now - x.t) / 864e5; x.t = now;
      if (now >= x.due) { x.due = next(now, x.ph); if (shown(x.v)) { if (seen) pops.push([f, words(x.v)]); x.v = 0; } }
    }
    pops.forEach(([f, text], i) => setTimeout(() => { if (f.node.isConnected) f.fan.money(text); }, i * 450));
    const pre = wallId + "|"; for (const id of acc.keys()) if (!id.startsWith(pre) || !fans.has(id.slice(pre.length))) acc.delete(id);
  }
  setInterval(tick, 1000);
  return { tick, balance, factor: id => factors[id] ?? 1, peek: () => [...acc.values()].map(x => ({ ...x })) };
})();

// Fans are kept between refreshes so a rig that drops is seen to coast to a stop.
let lastWall = null;
function drawWall(rows, a) {
  lastWall = [rows, a]; clearIdle();
  const wall = $("wall"), id = accountId(a) + S.myRig;
  if (id !== wallId) { wallId = id; fans.clear(); wall.replaceChildren(); }
  const down = rows.filter(r => !isOnline(r, S.offlineMinutes)); drawOffline(down, a); rows = rows.filter(r => isOnline(r, S.offlineMinutes));
  const n = rows.length, list = [...rows].sort((x, y) => x.worker.localeCompare(y.worker, undefined, { numeric: true })), keep = new Set(list.map(workerKey));
  let size = n <= 4 ? 248 : n <= 12 ? 180 : n <= 40 ? 124 : 88;
  // Y70 display (case touch screens like the HYTE Y70 Touch, 682 x 2560 upright): make the rigs as big as they
  // can be while every one fits on the screen, choosing how many go in each row.
  if (document.body.classList.contains("panel") && n) {
    const scale = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--scale")) || 1, gap = 22, words = 70;
    const across = wall.clientWidth || innerWidth - 40, tall = innerHeight - wall.getBoundingClientRect().top - 90;
    let best = 0; for (let c = 1; c <= Math.min(n, 8); c++) { const rows = Math.ceil(n / c), s = Math.min((across - (c - 1) * gap) / c, (tall - rows * words - (rows - 1) * gap) / rows); if (s > best) best = s; }
    size = Math.round(Math.max(72, Math.min(320, best / scale)));
  }
  document.documentElement.style.setProperty("--fan", (innerWidth < 800 && !document.body.classList.contains("panel") ? Math.min(size, document.body.classList.contains("phone") ? 156 : 140) : size) + "px");
  for (const [k, f] of fans) if (!keep.has(k)) { f.node.remove(); fans.delete(k); }
  list.forEach((r, i) => {
    const k = workerKey(r); let f = fans.get(k);
    if (!f) {
      const fan = makeFan(r.coin || (a.kind ? "" : a.coin.toUpperCase()), r.worker), sub = el("em", { class: "read" }), pay = el("em", { class: "pay" }), node = el("button", { class: "rig", onclick: () => openRig(f.row, a) });
      node.append(fan.node, el("strong", { title: r.worker }, r.worker), sub, pay); f = { fan, sub, pay, node }; fans.set(k, f);
    }
    const on = isOnline(r, S.offlineMinutes); f.row = r; f.node.classList.toggle("down", !on); f.sub.textContent = on ? reading(r) || "Running" : "Stopped";
    f.pay.textContent = S.showEarnings && r.daily !== null && on ? `${fmt.money(r.daily)} a day` : on && r.calc && S.showEarnings ? "Calculating pay" : "";
    if (wall.children[i] !== f.node) wall.insertBefore(f.node, wall.children[i] || null);
    f.fan.node.style.setProperty("--i", i); f.fan.set(on, r);
  });
  $("key").hidden = !n; $("coinsw").hidden = !n || !S.showEarnings; coinSwitches(); $("key").textContent = rows.some(r => r.temp !== null) ? "Hotter rigs move faster and light up more. The number is the temperature in °C. Pick a rig for details." : "Rigs at their 24-hour average or better move fastest and light up fully. Pick a rig for details.";
}
// Stopped rigs sit in their own folded section so they don't crowd the running ones.
function drawOffline(list, a) {
  const box = $("offline"), seen = seenAt[accountId(a)] || {}; box.hidden = !list.length; if (!list.length) return;
  const key = JSON.stringify(list.map(r => [r.worker, fmt.ago(seen[r.worker])])); if (box.dataset.key === key) return; box.dataset.key = key;
  $("offcount").textContent = `Offline (${list.length})`;
  $("offlist").replaceChildren(...[...list].sort((x, y) => (seen[y.worker] || 0) - (seen[x.worker] || 0) || x.worker.localeCompare(y.worker)).map(r => el("li", {}, el("button", { class: "bare link", onclick: () => openRig(r, a) }, r.worker), el("span", { class: "muted" }, seen[r.worker] ? `last running ${fmt.ago(seen[r.worker])}` : "not seen running yet"))));
}
// If the background check hasn't managed a reading lately (first run, or just signed in), ask for one now.
async function nudge(a) {
  if (a.kind === "sample") return;
  const { readAt = {} } = await chrome.storage.local.get("readAt");
  if (Date.now() - (readAt[accountId(a)] || 0) > 90000) chrome.storage.local.set({ poke: Date.now() });
}
let board = [], earns = false, rank = "streak";
function strip(c) {
  const word = x => x.up === null ? "not checked" : `running ${x.up.toFixed(0)}% of the day` + (earns && S.showEarnings ? `, about ${fmt.money(x.earned)}` : "");
  const k = Theme.get().streak, seen = c.cells.filter(x => x.up !== null), n = c.cells.length;
  return el("span", { class: "strip", role: "img", "data-shape": k.shape, "data-paint": k.paint, "data-days": n, "data-blank": k.blank ? "on" : "off", "data-glow": k.glow ? "on" : "off", "aria-label": `Last ${n} days: ${seen.filter(x => x.ok).length} of ${seen.length} checked days kept` }, c.cells.map((x, i) => {
    const p = n > 1 ? i / (n - 1) * 2 : 0, first = p < 1;
    return el("i", { class: x.up === null ? "none" : x.ok ? "ok" : x.up >= 40 ? "part" : "miss", style: `--n:${i};--u:${Math.max(8, Math.round(x.up || 0))}%;--a:var(--h${first ? 1 : 2});--b:var(--h${first ? 2 : 3});--p:${Math.round((first ? p : p - 1) * 100)}%`, title: `${new Date(x.day + "T12:00").toLocaleDateString([], { month: "short", day: "numeric" })}: ${word(x)}` });
  }));
}
async function drawBoard(body, a, rows) {
  const log = a.kind === "sample" ? sampleLog() : (await chrome.storage.local.get("daily")).daily?.[accountId(a)] || {};
  board = consistency(log, S.streakPercent, Theme.get().streak.days); earns = rows.some(r => r.daily !== null);
  if (!body.isConnected) return;
  if (!board.length) return body.replaceChildren(el("p", { class: "muted" }, "Streaks start with the first check, which is running now."));
  const money = earns && S.showEarnings, key = { streak: c => c.streak, uptime: c => c.uptime || 0, pay: c => c.perDay }[rank === "pay" && !money ? "streak" : rank];
  const list = [...board].sort((x, y) => key(y) - key(x) || (y.uptime || 0) - (x.uptime || 0) || x.worker.localeCompare(y.worker)), now = new Map();
  rows.forEach(r => { if (isOnline(r, S.offlineMinutes)) now.set(r.worker, (now.get(r.worker) || 0) + (r.daily || 0)); });
  const me = S.myRig.trim().toLowerCase();
  body.replaceChildren(el("div", { class: "scroll" }, el("table", { class: "board" },
    el("thead", {}, el("tr", {}, [["Rig"], ["Streak"], ["Best", "num"], [`Last ${Theme.get().streak.days} days`], ["Running", "num"], money && ["Average per day", "num"], money && ["Now, per day", "num"]].filter(Boolean).map(h => el("th", { class: h[1] }, h[0])))),
    el("tbody", {}, list.map(c => el("tr", { class: me && c.worker.toLowerCase() === me ? "me" : null },
      el("td", {}, rows.some(r => r.worker === c.worker) ? el("button", { class: "bare link", title: c.worker, onclick: () => openRig(rows.find(r => r.worker === c.worker), a) }, c.worker) : el("span", { class: "link", title: c.worker }, c.worker)),
      el("td", { class: "streak" }, el("b", {}, String(c.streak)), c.streak === 1 ? " day" : " days"), el("td", { class: "num" }, String(c.best)), el("td", {}, strip(c)), el("td", { class: "num" }, c.uptime === null ? "–" : c.uptime.toFixed(0) + "%"),
      money ? el("td", { class: "num" }, c.known ? fmt.money(c.perDay) : "–") : null, money ? el("td", { class: "num" }, now.has(c.worker) ? (rows.some(r => r.worker === c.worker && r.calc) ? "Calculating" : fmt.money(now.get(c.worker))) : "Stopped") : null))))),
    el("p", { class: "muted under" }, `A day is kept when the rig was running for at least ${S.streakPercent}% of that day's checks. Days this computer didn't check are left blank and don't break a streak.${money ? " Earnings are Kryptex estimates." : ""}`));
}
let made = [];
let redrawBoard = null;
function openRig(r, a) {
  const d = $("rig"), on = isOnline(r, S.offlineMinutes), fan = makeFan(r.coin || (a.kind ? "" : a.coin.toUpperCase()), r.worker), e = S.showEarnings;
  const info = dl([["Temperature", r.temp === null ? null : Math.round(r.temp) + " °C"], ["Power", r.watts === null ? null : fmt.int(r.watts) + " W"], ["Hashrate, 30 min", fmt.hash(r.hashrate)], ["24 h average", fmt.hash(r.h24)], ["Estimated per day", e && r.daily !== null ? fmt.money(r.daily) : null], ["Estimated per month", e && r.monthly !== null ? fmt.money(r.monthly) : null],
    ["Valid shares", fmt.int(r.valid)], ["Stale shares", fmt.int(r.stale)], ["Invalid shares", fmt.int(r.invalid)], ["Last share", r.last_share ? fmt.ago(r.last_share) : null], ["Reward scheme", r.scheme ? String(r.scheme).toUpperCase() : null], ["Miner", r.agent], ["Server", r.region ? String(r.region).toUpperCase() : null]]);
  const host = a.kind || isUsername(a) ? null : el("div", {}, el("p", { class: "muted" }, "Loading…"));
  const c = board.find(x => x.worker === r.worker), mine1 = made.find(x => x.worker === r.worker), own = a.kind && mine1 ? el("div", { class: "steady" }) : null;
  const steady = c ? el("div", { class: "steady" }, el("div", { class: "figures" }, [[fmt.days(c.streak), "Streak"], [fmt.days(c.best), "Best streak"], [c.uptime === null ? "–" : c.uptime.toFixed(0) + "%", "Running, last 30 days"], e && earns ? [fmt.money(c.perDay), "Average per day"] : null].filter(Boolean).map(([v, k]) => el("div", {}, el("b", {}, v), el("span", {}, k)))), strip(c)) : null;
  d.replaceChildren(...[el("div", { class: "detail" }, fan.node, el("div", {}, el("h2", { id: "rigname" }, r.worker), statusTag(on), info)), own, steady, host, el("form", { method: "dialog" }, el("button", {}, "Close"))].filter(Boolean));
  d.showModal(); fan.set(on, r);
  const drawOwn = () => {
    const h = el("div"), period = (k, t) => [fmt.money(series(mine1, k, "pay").total), t];
    own.replaceChildren(el("div", { class: "figures" }, (e ? [1] : []).flatMap(() => [period("day", "Last 24 hours"), period("week", "7 days"), period("month", "30 days"), period("year", "1 year"), period("all", "All time")]).map(([v, k]) => el("div", {}, el("b", {}, v), el("span", {}, k)))), rangePicker(drawOwn, e), h);
    graph(h, mine1, 220, "var(--series)");
  };
  if (own) drawOwn();
  if (host) fill(host, seq, () => api.workerChart(a, r.worker), x => chart(host, pts(x, "hashrate"), { format: fmt.hash, label: `Hashrate of ${r.worker}` }));
}
// Changes a figure in place, with a short glow when the number moves.
function setFigure(b, text) { if (b.textContent === text) return; const first = b.textContent === "…"; b.textContent = text; if (!first && Theme.get().motion) b.animate([{ color: getComputedStyle(b).getPropertyValue("--accent-text") }, { color: getComputedStyle(b).getPropertyValue("--ink") }], { duration: 1400, easing: "ease-out" }); }
function say(text, ...act) { $("state").textContent = text; $("act").replaceChildren(...act.filter(Boolean)); }
function sayRigs(rows) {
  const names = [...new Set(rows.map(r => r.worker))], up = new Set(rows.filter(r => isOnline(r, S.offlineMinutes)).map(r => r.worker)), down = names.filter(n => !up.has(n));
  if (!names.length) return S.myRig ? say(`No rig named "${S.myRig}"`, el("p", { class: "muted" }, "Check the spelling in Settings. It has to match the worker name exactly.")) : say("No rigs found", el("p", { class: "muted" }, globalThis.desktop ? "Copy a layout report and send it to whoever set this up." : "Open the Hardware page on Kryptex and leave it open in a tab, then refresh here. If your PCs still don't show, copy a layout report and send it to whoever set this up."), el("div", { class: "go" }, globalThis.desktop ? "" : openButton(), reportButton()));
  if (!down.length) return say(names.length === 1 ? `${names[0]} is running` : `All ${names.length} rigs running`);
  if (!up.size) return say(names.length === 1 ? `${names[0]} has stopped` : `All ${names.length} rigs stopped`);
  say(`${up.size} of ${names.length} rigs running`);
}
// The sign-in and error screens show one big fan standing still.
function idle() { clearIdle(); const f = makeFan(""); f.node.id = "idle"; f.node.classList.add("idle"); return f.node; }
function clearIdle() { document.getElementById("idle")?.remove(); }
function openButton(primary) { return el("button", { class: primary ? "primary" : null, onclick: () => globalThis.desktop ? desktop.signIn() : window.open(SITE + "/site/hardware", "_blank", "noopener") }, globalThis.desktop ? "Sign in" : "Open Kryptex"); }
function reportButton() {
  return el("button", { onclick: async e => {
    const b = e.currentTarget; b.disabled = true;
    try { await navigator.clipboard.writeText(globalThis.desktop ? await desktop.report() : pageReport(await getPage("/site/hardware"))); b.textContent = "Report copied"; } catch (x) { b.textContent = x.message; } b.disabled = false;
  } }, "Copy layout report");
}
function sayError(e) {
  wallId = null; fans.clear(); $("wall").replaceChildren(); $("key").hidden = $("offline").hidden = true; applyRigs = null; repaint = null; lastRows = []; $("figures").replaceChildren(); main.replaceChildren(); $("hero").append(idle()); 
  const sample = el("button", { onclick: () => { sampling = true; reload(); } }, "Look around with sample rigs");
  // The link page: a stopped or incomplete link.
  if (e.gone) { clearIdle(); return say(e.title || "This link doesn't work", el("p", { class: "muted" }, e.message + ".")); }
  if (e.unread) return say(globalThis.desktop ? "Can't read your rigs yet" : "Open your Hardware page", el("p", { class: "muted" }, e.message + (globalThis.desktop ? "." : ", then come back here.")), el("div", { class: "go" }, globalThis.desktop ? "" : openButton(true), reportButton()));
  if (e.open) {
    const go = openButton(true);
    const check = /check your browser/.test(e.message);
    return say(check && !globalThis.desktop ? "Kryptex needs a quick check" : "Sign in to see your rigs", el("p", { class: "muted" }, globalThis.desktop ? "Use the Kryptex email and password for these rigs. The sign-in is only used to read the stats." : check ? "Open Kryptex once so it can check your browser, then come back here." : "Sign in on Kryptex's own page, then come back. Rig Stats never sees your password."), el("div", { class: "go" }, go, sample));
  }
  say("Can't load your rigs", el("p", { class: "muted" }, e.message + "."), el("div", { class: "go" }, el("button", { class: "primary", onclick: render }, "Try again"), sample));
}

function card(title, { wide, tools, part } = {}) {
  const body = el("div", {}, el("p", { class: "muted" }, "Loading…"));
  return { node: el("section", { class: "sec" + (wide ? " wide" : ""), "data-part": part }, el("div", { class: "top" }, el("h2", {}, title), tools), body), body };
}
// Each card loads on its own, so one failing endpoint never blanks the rest.
async function fill(body, my, load, render) {
  try { const d = await load(); if (my === seq) render(d); return d; }
  catch (e) { if (my === seq) body.replaceChildren(errorBox(e)); return null; }
}
const pts = (a, f) => (Array.isArray(a) ? a : []).map(p => ({ t: toMs(p.timestamp ?? p.date), v: num(p[f]) }));
const dl = rows => el("dl", {}, rows.filter(r => r[1] !== null && r[1] !== undefined && r[1] !== "–").flatMap(([k, v]) => [el("dt", {}, k), el("dd", {}, v)]));
function table(heads, rows, empty) {
  if (!rows.length) return el("p", { class: "muted" }, empty);
  return el("div", { class: "scroll" }, el("table", {}, el("thead", {}, el("tr", {}, heads.map(h => el("th", { class: h[1] }, h[0])))), el("tbody", {}, rows.map(r => el("tr", {}, r.map((c, i) => el("td", { class: heads[i][1] }, c)))))));
}
function idCell(v) { return v ? el("button", { class: "link", title: v + " (click to copy)", onclick: async e => { const b = e.currentTarget; await navigator.clipboard.writeText(v); b.textContent = "Copied"; setTimeout(() => { b.textContent = fmt.short(v); }, 1200); } }, fmt.short(v)) : "–"; }

function render() {
  const my = ++seq, a = acct;
  if (!a) {
    sayError({ message: "", open: false }); say("Add your wallet to start", el("p", { class: "muted" }, "Enter the coin you mine on Kryptex Pool and your wallet address. No password needed."));
    $("settings").hidden = false; $("toggle").setAttribute("aria-expanded", "true"); $("updated").textContent = ""; return;
  }
  const coin = a.coin.toUpperCase(), site = !!a.kind, money = S.showEarnings && !site && !isUsername(a), siteMoney = S.showEarnings && site;
  applyRigs = null; Live.reset();
  const kpi = {}, kpis = el("div", { class: "figures", id: "figures" });
  const addKpi = (k, label) => { kpi[k] = el("b", {}, "…"); kpis.append(el("div", {}, kpi[k], el("span", {}, label))); };
  if (site) addKpi("watts", "Power");
  if (siteMoney) { addKpi("bal", "Account balance"); addKpi("daily", "All together, per day"); addKpi("monthly", "All together, per month"); }
  if (money) { addKpi("bal", "Unpaid balance"); addKpi("week", "Earned, 7 days"); addKpi("month", "Earned, 30 days"); addKpi("paid", "Paid out in total"); }
  const grid = el("div", { class: "grid" });
  $("figures").replaceWith(kpis); main.replaceChildren(grid);
  const put = (t, o) => { const c = card(t, o); grid.append(c.node); return c.body; };

  // Consistency: always shows everyone, even when the rest is narrowed to one rig.
  const by = el("select", { "aria-label": "Rank by" }, [["streak", "Longest streak"], ["uptime", "Most time running"], S.showEarnings && site ? ["pay", "Highest earnings"] : null].filter(Boolean).map(([v, t]) => el("option", { value: v, selected: v === rank }, t)));
  const cb = put("Consistency", { wide: true, part: "streaks", tools: by }); let all = [];
  redrawBoard = () => { if (my === seq && all.length && !cb.contains(document.activeElement)) drawBoard(cb, a, all); };
  by.onchange = () => { rank = by.value; drawBoard(cb, a, all); };


  // Workers
  const find = el("input", { type: "search", placeholder: "Find a rig", "aria-label": "Find a rig", value: search, oninput: e => { search = e.target.value; if (rows) drawWorkers(); } });
  const wb = put(S.myRig ? "My rig" : "Every rig", { wide: true, part: "table", tools: S.myRig ? null : find });
  let rows = null, total = 0;
  function drawWorkers() {
    const q = search.trim().toLowerCase();
    const val = { worker: r => String(r.worker).toLowerCase(), status: r => +isOnline(r, S.offlineMinutes), scheme: r => String(r.scheme || ""), hashrate: r => num(r.hashrate) || 0, coin: r => r.coin || "", temp: r => num(r.temp) ?? -1, watts: r => num(r.watts) || 0, h24: r => num(r.h24) || 0, daily: r => num(r.daily) || 0, monthly: r => num(r.monthly) || 0, valid: r => num(r.valid) || 0, agent: r => r.agent || "", last_share: r => toMs(r.last_share) || 0 };
    const held = wb.contains(document.activeElement) ? document.activeElement.textContent.replace(/ [↑↓]$/, "") : null;
    const view = rows.filter(r => a.kind && !q && !S.myRig ? isOnline(r, S.offlineMinutes) : S.myRig || !q || String(r.worker).toLowerCase().includes(q)).sort((x, y) => { const p = val[sort.k](x), z = val[sort.k](y); return (p < z ? -1 : p > z ? 1 : 0) * sort.dir; });
    if (!view.length) return wb.replaceChildren(el("p", { class: "muted" }, S.myRig ? `No worker named "${S.myRig}" on this wallet. Check the name in Settings.` : rows.length ? (q ? "No rig matches that search." : "Nothing is running right now.") : "No workers have mined to this wallet recently."));
    const cols = [["worker", "Rig"], ["status", "Status"], ["coin", "Coin"], ["scheme", "Scheme"], ["temp", "Temperature", "num"], ["watts", "Power", "num"], ["hashrate", "Hashrate, 30 min", "num"], ["h24", "24 h average", "num"], ["daily", "Per day", "num"], ["monthly", "Per month", "num"], ["valid", "Valid / stale / invalid", "num"], ["last_share", "Last share", "num"], ["agent", "Miner"]]
      .filter(([k]) => a.kind === "account" ? ["worker", "status", "temp", "watts", "hashrate", "daily", "monthly"].includes(k) && (S.showEarnings || !["daily", "monthly"].includes(k)) && (k !== "hashrate" || rows.some(r => r.hashrate !== null)) : ["worker", "status"].includes(k) || ((S.showEarnings || !["daily", "monthly"].includes(k)) && rows.some(r => r[k] !== null && r[k] !== "")))
      // A Kryptex account mixes app PCs and pool rigs, so it keeps one short set of columns for both.
      .map(c => a.kind === "account" && c[0] === "hashrate" ? ["hashrate", "Hashrate", "num"] : c);
    const tb = el("tbody");
    for (const r of view) {
      const cell = {
        worker: () => el("button", { class: "bare link", onclick: () => openRig(r, a) }, r.worker),
        status: () => statusTag(isOnline(r, S.offlineMinutes)), coin: () => r.coin || "–", scheme: () => String(r.scheme || "–").toUpperCase(),
        temp: () => r.temp === null ? "–" : Math.round(r.temp) + " °C", watts: () => r.watts === null ? "–" : fmt.int(r.watts) + " W", hashrate: () => fmt.hash(r.hashrate), h24: () => fmt.hash(r.h24), daily: () => r.calc ? "Calculating" : fmt.money(r.daily), monthly: () => fmt.money(r.monthly),
        valid: () => r.stale === null ? fmt.big(r.valid) : [r.valid, r.stale, r.invalid].map(fmt.int).join(" / "),
        last_share: () => el("span", { title: fmt.date(r.last_share) }, fmt.ago(r.last_share)), agent: () => (r.agent || "–") + (r.region ? ` (${String(r.region).toUpperCase()})` : ""),
      };
      tb.append(el("tr", {}, cols.map(([k, , c]) => el("td", { class: c }, cell[k]()))));
    }
    wb.replaceChildren(...[el("div", { class: "scroll" }, el("table", {}, el("thead", {}, el("tr", {}, cols.map(([k, t, c]) => el("th", { class: c, "aria-sort": sort.k === k ? (sort.dir > 0 ? "ascending" : "descending") : null },
      el("button", { onclick: () => { sort = { k, dir: sort.k === k ? -sort.dir : (c ? -1 : 1) }; drawWorkers(); } }, t + (sort.k === k ? (sort.dir > 0 ? " ↑" : " ↓") : "")))))), tb)),
      total > rows.length && !S.myRig ? el("p", { class: "muted" }, `Kryptex reports ${total} workers but only listed ${rows.length}.`) : null].filter(Boolean));
    if (held) [...wb.querySelectorAll("button")].find(b => b.textContent.replace(/ [↑↓]$/, "") === held)?.focus();
  }
  const pWorkers = fill(wb, my, async () => { try { return await api.workers(a); } catch (e) { if (my === seq) { failed = true; seq++; sayError(e); $("updated").textContent = ""; $("updated").classList.remove("live"); } throw e; } }, d => {
    all = d.rows; rows = mine(d.rows, S.myRig); total = d.count; failed = false;
    GraphsView.load(a).then(x => { made = x; });
    const apply = d => {
      all = d.rows; rows = mine(d.rows, S.myRig); total = d.count;
      if (!all.length) cb.replaceChildren(el("p", { class: "muted" }, "No rigs to rank yet."));
      lastRows = rows; repaint = () => drawWall(rows, a); sayRigs(rows); drawWall(rows, a); Studio.live();
      const unlisted = (d.meta?.total || 0) - new Set(d.rows.map(r => r.worker)).size;
      if (unlisted > 0 && !S.myRig) $("act").append(el("p", { class: "muted" }, `Kryptex counts ${unlisted} more ${unlisted === 1 ? "PC" : "PCs"} as offline, but doesn't say which.`));
      const m = S.myRig ? null : d.meta, w = m?.watts ?? (rows.some(r => r.watts !== null) ? rows.reduce((t, r) => t + (r.watts || 0), 0) : null);
      const list = m?.hash?.length ? m.hash : rows.every(r => r.hashrate === null) ? [] : hashByCoin(rows);
      const heads = list.slice(0, 4).map(([c, v], _, l) => [l.length > 1 ? `${c} hashrate` : "Hashrate", fmt.hash(v)]), before = [...kpis.querySelectorAll("[data-hash]")];
      if (before.map(x => x.lastChild.textContent).join() === heads.map(h => h[0]).join()) before.forEach((x, i) => setFigure(x.firstChild, heads[i][1]));
      else { before.forEach(x => x.remove()); kpis.prepend(...heads.map(([t, v]) => el("div", { "data-hash": true }, el("b", {}, v), el("span", {}, t)))); }
      if (kpi.watts) { kpi.watts.parentNode.hidden = w === null; setFigure(kpi.watts, fmt.int(w) + " W"); }
      if (siteMoney) { setFigure(kpi.daily, fmt.money(m?.daily ?? rows.reduce((t, r) => t + (r.daily || 0), 0))); setFigure(kpi.monthly, fmt.money(m?.monthly ?? rows.reduce((t, r) => t + (r.monthly || 0), 0))); }
      drawWorkers();
    };
    apply(d); redrawBoard(); nudge(a); Live.good(); GraphsView.live(all, Date.now());
    if (site && all.length) applyRigs = apply;
  });
  pWorkers.then(d => { if (my === seq && !site) $("updated").textContent = d ? "Updated " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Update failed"; });

  if (site) {
    setBalance = b => { if (kpi.bal && b.btc) setFigure(kpi.bal, `${b.btc} BTC${b.fiat ? " ≈ " + b.fiat : ""}`); };
    if (a.kind === "sample") setBalance({ btc: "0.00184200" }); else if (siteMoney) api.accountBalance().then(b => { if (my === seq) { b.btc ? setBalance(b) : kpi.bal.textContent = "–"; Earn.balance(accountId(a), b); } }).catch(() => { if (my === seq) kpi.bal.textContent = "–"; });
    grid.append(el("p", { class: "muted wide" }, (siteMoney ? "Daily and monthly figures are Kryptex's own estimates, in your account's currency. " : "") + (globalThis.desktop ? "" : "Payouts are on Kryptex itself. "), openKryptex() || ""));
    return;
  }

  // Hashrate history
  if (!isUsername(a)) {
  const hb = put(S.myRig ? "My rig's hashrate" : "Hashrate history", { wide: true });
  fill(hb, my, () => S.myRig ? api.workerChart(a, S.myRig) : api.chart(a), d => chart(hb, pts(d, "hashrate"), { format: fmt.hash, label: "Hashrate" }));
  } else grid.append(el("p", { class: "muted wide" }, "Kryptex keeps balance, payouts and charts private for account usernames, so only the rigs are listed here."));

  if (money) {
    const bb = put("Balance" + (S.myRig ? " (whole wallet)" : ""));
    fill(bb, my, () => api.balance(a), d => {
      kpi.bal.textContent = `${fmt.coin(d.total)} ${coin}`;
      const t = num(d.threshold), pct = t ? Math.max(0, Math.min(100, (num(d.total) || 0) / t * 100)) : null;
      bb.replaceChildren(...[pct === null ? null : el("div", {}, el("p", {}, `${pct.toFixed(0)}% of the way to the next payout`), el("div", { class: "meter", role: "progressbar", "aria-label": "Progress to payout", "aria-valuenow": Math.round(pct), "aria-valuemin": 0, "aria-valuemax": 100 }, Object.assign(el("i"), { style: `width:${pct}%` }))),
        el("br"), dl([["Confirmed", fmt.coin(d.confirmed)], ["Unconfirmed", fmt.coin(d.unconfirmed)], ["Payout threshold", fmt.coin(d.threshold)]])].filter(Boolean));
    }).then(d => { if (!d && my === seq) kpi.bal.textContent = "–"; });
    api.payoutStats(a).then(d => { if (my !== seq) return; kpi.week.textContent = `${fmt.coin(d.reward?.week)} ${coin}`; kpi.month.textContent = `${fmt.coin(d.reward?.month)} ${coin}`; kpi.paid.textContent = `${fmt.coin(d.paid)} ${coin}`; }).catch(() => { if (my === seq) kpi.week.textContent = kpi.month.textContent = kpi.paid.textContent = "–"; });

    const rb = put(`Daily rewards (${coin})`);
    fill(rb, my, () => api.rewards(a), d => chart(rb, pts(d, "reward"), { kind: "bar", daily: true, format: fmt.coin, label: "Daily rewards" }));

    const csv = el("a", { href: `${API}/${enc(a.coin)}/api/v1/miner/payouts/${enc(a.address)}/csv`, target: "_blank", rel: "noreferrer" }, "Download CSV");
    paged(put("Payouts", { tools: csv }), my, p => api.payouts(a, p), [["Date"], ["Amount", "num"], ["Status"], ["Transaction"]], r => [fmt.date(r.date), fmt.coin(r.received), String(r.status || "–"), idCell(r.txid)], "No payouts yet.");
  }
  if (!isUsername(a)) paged(put("Blocks found"), my, p => api.blocks(a, p), [["Date"], ["Height", "num"], ["Worker"], ["Reward", "num"], ["Effort", "num"], ["Status"]], r => [fmt.date(r.date), fmt.int(r.height), String(r.worker || "–"), money ? fmt.coin(r.reward) : "–", num(r.miner_effort) === null ? "–" : String(+num(r.miner_effort).toFixed(2)), String(r.status || "–")], "No blocks found yet. This is normal unless you mine solo.");

  // Coin price, pool, network
  const range = el("select", { "aria-label": "Price range" }, ["day", "week", "month", "year"].map(r => el("option", { value: r, selected: r === "week" }, "Past " + r)));
  const pb = put(`${coin} price`, { tools: range });
  const price = () => fill(pb, my, () => api.price(a.coin, range.value), d => chart(pb, pts(d, "price"), { format: fmt.price, label: "Coin price", zero: false }));
  range.onchange = price; price();
  const ib = put("Pool");
  fill(ib, my, () => api.poolInfo(a.coin), d => ib.replaceChildren(dl([["Coin", d.name], ["Pool hashrate", fmt.hash(d.hashrate)], ["Miners", fmt.int(d.miners)], ["Workers", fmt.int(d.workers)], ["Fee", num(d.fee) === null ? null : `${num(d.fee)}${d.fee_type ? " (" + String(d.fee_type).toUpperCase() + ")" : ""}`], ["Minimum payout", fmt.coin(d.minpay)], ["Block height", fmt.int(d.height)], ["Servers", (d.servers || []).length ? String(d.servers.length) : null]])));
  const nb = put("Network");
  fill(nb, my, () => api.net(a.coin), d => { const s = ["day", "week", "month", "year"].map(k => d[k]).find(x => x && x.length) || [], l = [...s].sort((x, y) => toMs(x.timestamp) - toMs(y.timestamp)).pop(); nb.replaceChildren(l ? dl([["Network hashrate", fmt.hash(l.net_hashrate)], ["Difficulty", fmt.big(l.difficulty)], ["As of", fmt.date(l.timestamp)]]) : el("p", { class: "muted" }, "No data yet.")); });
}

function paged(body, my, load, heads, map, empty) {
  let page = 1, size = 0;
  const go = () => fill(body, my, () => load(page), d => {
    const r = d.results || [], count = num(d.count) || 0; if (page === 1) size = r.length;
    const pages = size ? Math.max(1, Math.ceil(count / size)) : 1;
    body.replaceChildren(...[table(heads, r.map(map), empty), pages > 1 ? el("div", { class: "pager" }, el("button", { disabled: page <= 1, onclick: () => { page--; go(); } }, "Previous"), el("button", { disabled: page >= pages, onclick: () => { page++; go(); } }, "Next"), el("span", { class: "muted" }, `Page ${page} of ${pages}`)) : null].filter(Boolean));
  });
  go();
}

async function reload() {
  S = await loadSettings(); if (sampling) S.accounts = [SAMPLE]; $("sample").hidden = !sampling;
  document.title = S.teamName; $("team").textContent = S.teamName;
  acct = S.accounts.find(a => accountId(a) === S.selected) || S.accounts[0] || null;
  $("account").hidden = !S.accounts.length; $("tabs").children[1].hidden = !acct?.kind; if (!acct?.kind && !$("graphsview").hidden) view("rigs");
  const kept = await chrome.storage.local.get(["daily", "seenAt"]); logCache = kept.daily || {}; seenAt = kept.seenAt || {};
  $("account").replaceChildren(...S.accounts.map(a => el("option", { value: accountId(a), selected: a === acct }, (a.name || fmt.short(a.address)) + (a.kind ? "" : ` (${a.coin.toUpperCase()})`))));
  $("myrig").value = S.myRig; $("offmin").value = S.offlineMinutes; $("alerts").checked = S.alerts;
  $("own").replaceChildren(...(S.own.length ? [table([["Name"], ["Coin"], ["Address"], [""]], S.own.map(a => [a.name || "–", a.coin.toUpperCase(), fmt.short(a.address), el("button", { onclick: async () => { await chrome.storage.local.set({ accounts: S.own.filter(x => x !== a) }); reload(); } }, "Remove")]), "")] : []));
  render();
}

$("account").onchange = async e => { await chrome.storage.local.set({ selected: e.target.value }); reload(); };
$("refresh").onclick = render;
$("toggle").onclick = () => { const h = $("settings").hidden = !$("settings").hidden; $("toggle").setAttribute("aria-expanded", String(!h)); };
$("myrig").onchange = async e => { await chrome.storage.local.set({ myRig: e.target.value.trim() }); reload(); };
$("offmin").onchange = async e => { const v = Math.min(1440, Math.max(5, num(e.target.value) || 15)); await chrome.storage.local.set({ offlineMinutes: v }); reload(); };
$("alerts").onchange = e => chrome.storage.local.set({ alerts: e.target.checked });
// The coin animation has three switches (here, Settings and Studio) that share one setting, kept in the theme.
function coinSwitches() { const on = Theme.get().cash; $("coinpops").checked = on; $("coinsw").setAttribute("aria-checked", String(on)); }
function setCoins(on) { Theme.use({ ...Theme.get(), cash: on }); coinSwitches(); }
$("coinpops").onchange = e => setCoins(e.target.checked);
// Phone app: a stat viewer. Rigs, Graphs, Market and Studio sit in a tab bar at the bottom; the Mine tab and the
// wall displays are left out.
if (globalThis.desktop?.phone || globalThis.RIG_BUILD?.phone || new URLSearchParams(location.search).has("phone")) document.body.classList.add("phone"); $("coinsw").onclick = () => setCoins(!Theme.get().cash);
$("add").onsubmit = async e => {
  e.preventDefault();
  const a = { name: $("aname").value.trim(), coin: $("acoin").value.trim().toLowerCase(), address: cleanAddress($("aaddr").value) }, err = $("adderr"), b = e.submitter;
  err.hidden = true;
  const fail = m => { err.textContent = m; err.hidden = false; };
  if (!a.address) return fail("Enter a wallet address.");
  if (S.accounts.some(x => accountId(x) === accountId(a))) return fail("That wallet is already added.");
  if (b) b.disabled = true;
  try { await api.workers(a); } catch (x) { return fail(`Not added. ${x.message}.`); } finally { if (b) b.disabled = false; }
  await chrome.storage.local.set({ accounts: [...S.own, a], selected: accountId(a) });
  e.target.reset(); $("settings").hidden = true; $("toggle").setAttribute("aria-expanded", "false"); reload();
};
chrome.storage.onChanged.addListener((c, area) => { if (area === "local" && (c.daily || c.sign)) chrome.storage.local.get(["daily", "seenAt"]).then(k => { logCache = k.daily || {}; seenAt = k.seenAt || {}; redrawBoard?.(); if (acct?.kind) GraphsView.load(acct).then(x => { made = x; }); });
  if (area === "local" && c.pageRigs && !sampling && !$("rig").open && !$("wall").children.length) render(); });
$("unsample").onclick = () => { sampling = false; reload(); };
// Wall display, and Y70 display: the same full-screen view of the rigs, laid out for a tall case touch screen.
const redraw = () => { if (lastWall) drawWall(...lastWall); };
const tv = (on, panel = false) => {
  document.body.classList.toggle("tv", on); document.body.classList.toggle("panel", on && panel);
  $("exit").textContent = panel ? "Leave Y70 display" : "Leave wall display";
  if (on) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen();
  setTimeout(redraw, 350);
};
$("tv").onclick = () => tv(true); $("panel").onclick = () => tv(true, true); $("exit").onclick = () => tv(false);
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) document.body.classList.remove("tv", "panel"); setTimeout(redraw, 350); });
let resized = 0; addEventListener("resize", () => { clearTimeout(resized); if (document.body.classList.contains("panel")) resized = setTimeout(redraw, 250); });
$("rig").addEventListener("click", e => { if (e.target === $("rig")) $("rig").close(); });
// Coming back from the Kryptex sign-in page: try again.
addEventListener("focus", () => { if (failed && !sampling) { failed = false; render(); } });
if (globalThis.desktop) { desktop.onSignedIn(() => { if (!sampling) render(); }); $("signout").hidden = false; $("signout").onclick = async () => { await desktop.signOut(); await chrome.storage.local.set({ pageRigs: null }); render(); }; }
function view(v) {
  const g = v === "graphs"; $("rigsview").hidden = v !== "rigs"; $("graphsview").hidden = !g; $("studioview").hidden = v !== "studio"; $("marketview").hidden = v !== "market"; $("mineview").hidden = v !== "mine"; for (const b of $("tabs").children) b.setAttribute("aria-pressed", String(b.value === v)); GraphsView.show(g); Studio.show(v === "studio"); Market.show(v === "market"); MineView.show(v === "mine");
  history.replaceState(null, "", v !== "rigs" ? "#" + v : location.pathname + location.search);
}
for (const b of $("tabs").children) b.onclick = () => view(b.value);
const tabAtStart = ["#graphs", "#studio", "#market", "#mine"].includes(location.hash) ? location.hash.slice(1) : "rigs";
fanDefs();
api.index().then(d => $("coins").append(...Object.entries(d).map(([k, v]) => el("option", { value: k }, v.name || v.ticker || k)))).catch(() => {});
// Refresh every 2 minutes, but only while someone is looking and not mid-task.
setInterval(() => { if (!document.hidden && acct && !acct.kind && !failed && !$("rig").open && !main.contains(document.activeElement)) render(); }, 120000);
Theme.load().then(reload).then(() => { if (acct?.kind || ["studio", "market"].includes(tabAtStart)) view(tabAtStart); });
