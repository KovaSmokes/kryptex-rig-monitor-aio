"use strict";
const { contextBridge, ipcRenderer: ipc } = require("electron");
contextBridge.exposeInMainWorld("desktop", {
  config: ipc.sendSync("config"), load: keys => ipc.invoke("load", keys), save: o => ipc.invoke("save", o), get: u => ipc.invoke("get", u),
  account: () => ipc.invoke("account"), balance: () => ipc.invoke("balance"), report: () => ipc.invoke("report"),
  signIn: () => ipc.invoke("sign-in"), signOut: () => ipc.invoke("sign-out"), focus: () => ipc.invoke("focus"),
  live: () => ipc.invoke("live"), onSignedIn: f => { ipc.on("signed-in", () => f()); }, onAway: f => { ipc.on("away", (e, on) => f(on === true)); },
  miningUser: () => ipc.invoke("mining-user"),
  share: { state: () => ipc.invoke("share-state"), set: on => ipc.invoke("share-set", on), renew: () => ipc.invoke("share-new"), push: d => ipc.invoke("share-push", d) },
  kryptex: { state: () => ipc.invoke("kx-state"), start: () => ipc.invoke("kx-start"), stop: () => ipc.invoke("kx-stop"), show: () => ipc.invoke("kx-show"), device: (id, on) => ipc.invoke("kx-device", id, on) },
});
