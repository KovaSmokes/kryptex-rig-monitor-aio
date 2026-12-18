"use strict";
// In the Windows app there is no extension API, so provide the few pieces used here.
if (globalThis.desktop) {
  const changed = [], alarms = [];
  globalThis.RIG_CONFIG = { ...globalThis.RIG_CONFIG, ...desktop.config };
  globalThis.importScripts = () => {};
  globalThis.chrome = {
    storage: { local: {
      get: async k => { const all = await desktop.load(); return Object.fromEntries([].concat(k).filter(x => x in all).map(x => [x, all[x]])); },
      set: async o => { await desktop.save(o); const c = Object.fromEntries(Object.keys(o).map(k => [k, {}])); changed.forEach(f => f(c, "local")); },
    }, onChanged: { addListener: f => changed.push(f) } },
    alarms: { onAlarm: { addListener: f => alarms.push(f) } },
    runtime: { onInstalled: { addListener() {} }, onStartup: { addListener() {} }, openOptionsPage() {} },
    action: { setBadgeText() {}, setBadgeBackgroundColor() {}, setTitle() {} },
    notifications: { onClicked: { addListener() {} }, clear() {}, create: o => { if (!globalThis.Notification) return; const n = new Notification(o.title, { body: o.message }); n.onclick = () => desktop.focus(); } },
  };
  setInterval(() => alarms.forEach(f => f({ name: "poll" })), 60000);
  setTimeout(() => alarms.forEach(f => f({ name: "poll" })), 5000);
}
