// Builds the link page (www) from the shared screens in ../extension: Rigs, Graphs, Market and Studio, view only.
// It reads the numbers a PC shares through Rig Stats' Share to phones; see worker.js and bridge.js.
const fs = require("fs"), path = require("path"), src = path.join(__dirname, "../extension"), www = path.join(__dirname, "www");
const { version } = JSON.parse(fs.readFileSync(path.join(src, "manifest.json"), "utf8"));
fs.rmSync(www, { recursive: true, force: true }); fs.cpSync(src, www, { recursive: true });
// Not used on the link page: the extension's own files, the background checker (the PC does the checking), the Mine
// tab and the update notice.
for (const f of ["manifest.json", "README.txt", "popup.html", "popup.js", "page.js", "background.js", "desktop-poll.js", "update.js", "mineview.js", "sharing.js"]) fs.rmSync(path.join(www, f), { force: true });
fs.writeFileSync(path.join(www, "build.js"), `"use strict";\nglobalThis.RIG_BUILD = { version: "${version}", repo: "", phone: true, web: true };\n`);
fs.copyFileSync(path.join(__dirname, "bridge.js"), path.join(www, "bridge.js"));
const dash = path.join(www, "dashboard.html");
let html = fs.readFileSync(dash, "utf8");
if (!html.includes('<script src="config.js">')) throw new Error("dashboard.html changed: config.js not found");
html = html.replace(/<meta http-equiv="Content-Security-Policy" content="[^"]*">/, `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'">`);
html = html.replace(/<meta name="viewport" content="([^"]*)">/, (m, c) => `<meta name="viewport" content="${c.includes("viewport-fit") ? c : c + ", viewport-fit=cover"}"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="theme-color" content="#181e26"><link rel="apple-touch-icon" href="icons/128.png">`);
html = html.replace('<script src="config.js">', '<script src="bridge.js"></script><script src="config.js">');
for (const s of ["desktop-poll.js", "update.js", "mineview.js", "sharing.js"]) html = html.replace(`<script src="${s}"></script>`, "");
fs.writeFileSync(path.join(www, "index.html"), html); fs.rmSync(dash);
// Mine tab code is referenced by the dashboard; give it an empty stand-in.
fs.writeFileSync(path.join(www, "mineview.js"), `"use strict";\nconst MineView = { show() {} };\n`);
html = fs.readFileSync(path.join(www, "index.html"), "utf8").replace('<script src="live.js">', '<script src="mineview.js"></script><script src="live.js">');
fs.writeFileSync(path.join(www, "index.html"), html);
// Security headers for every page the server sends.
fs.writeFileSync(path.join(www, "_headers"), "/*\n  X-Frame-Options: DENY\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Content-Security-Policy: frame-ancestors 'none'\n");
console.log(`Rig Stats ${version} link page`);
