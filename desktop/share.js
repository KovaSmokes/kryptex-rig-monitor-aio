"use strict";
// Share to phones: sends this PC's finished rig numbers to a private link on the Rig Stats share server, so phones can
// look at them in a browser. Only numbers go: the Kryptex sign-in, cookies and pages never leave this process.
// The link's secret key stays in this file's state and is never shown to the page.
const crypto = require("crypto"), fs = require("fs"), path = require("path"), QR = require("qrcode");
const b64 = n => crypto.randomBytes(n).toString("base64url");
const EVERY = 55000, MAX = 1400000;

module.exports = function share({ dir, server, fetch }) {
  const file = path.join(dir, "share.json");
  let st = { on: false, id: "", key: "", name: "", made: false, at: 0, err: "" };
  try { st = { ...st, ...JSON.parse(fs.readFileSync(file, "utf8")) }; } catch { /* first time */ }
  const keep = () => { fs.writeFileSync(file + ".tmp", JSON.stringify(st)); fs.renameSync(file + ".tmp", file); };
  const fresh = () => { st.id = b64(16).slice(0, 22); st.key = b64(32).slice(0, 43); st.made = false; st.at = 0; st.err = ""; };
  const link = () => st.id ? `${server}/#${st.id}` : "";
  let qrFor = "", qr = "";
  async function state() {
    if (!server) return { server: false };
    if (st.on && link() !== qrFor) { qrFor = link(); qr = "data:image/svg+xml;base64," + Buffer.from(await QR.toString(qrFor, { type: "svg", margin: 1, errorCorrectionLevel: "M" })).toString("base64"); }
    return { server: true, on: st.on, url: st.on ? link() : "", qr: st.on ? qr : "", name: st.name, at: st.at, err: st.err };
  }
  async function stop() {
    if (!st.id || !st.made) return;
    try { await fetch(`${server}/api/link/${st.id}`, { method: "DELETE", headers: { authorization: "Bearer " + st.key }, signal: AbortSignal.timeout(15000) }); } catch { /* it's forgotten after 30 days anyway */ }
    st.made = false;
  }
  let busy = false, lastTry = 0;
  async function push(data) {
    if (!server || !st.on || busy || !data || typeof data !== "object") return state();
    if (Date.now() - lastTry < EVERY) return state();
    busy = true; lastTry = Date.now();
    try {
      const body = { ...data, name: st.name || "Rig Stats" };
      let text = JSON.stringify(body);
      if (text.length > MAX) { delete body.minutes; text = JSON.stringify(body); }
      if (text.length > MAX) { delete body.quarters; text = JSON.stringify(body); }
      if (text.length > MAX) { body.daily = {}; text = JSON.stringify(body); }
      const r = await fetch(`${server}/api/link/${st.id}${st.made ? "" : "?new=1"}`, { method: "PUT", headers: { authorization: "Bearer " + st.key, "content-type": "application/json" }, body: text, signal: AbortSignal.timeout(20000) });
      if (r.ok) { st.made = true; st.at = Date.now(); st.err = ""; }
      else if (r.status === 404) { st.made = false; st.err = "The link was stopped. Make a new link to share again."; }
      else if (r.status === 429) { if (!st.made) st.err = "The share server is busy. Rig Stats will try again in a minute."; }
      else st.err = `The share server answered with an error (${r.status}). Rig Stats will try again in a minute.`;
    } catch { st.err = "Couldn't reach the share server. Rig Stats will try again in a minute."; }
    finally { busy = false; keep(); }
    return state();
  }
  return {
    state,
    async set(on) {
      if (!server) return state();
      on = !!on;
      if (on && !st.id) fresh();
      if (!on) await stop();
      st.on = on; st.err = ""; lastTry = 0; keep(); return state();
    },
    async name(n) { st.name = String(n || "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 40); keep(); lastTry = 0; return state(); },
    async renew() { if (!server) return state(); await stop(); fresh(); keep(); lastTry = 0; return state(); },
    push,
  };
};
