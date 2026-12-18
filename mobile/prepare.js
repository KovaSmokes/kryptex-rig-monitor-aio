// Copies the shared screens from ../extension into the phone app (www), stamps the version and repo, and marks the
// build as the phone app: a stat viewer with Rigs, Graphs, Market and Studio, and no Mine tab.
const fs = require("fs"), path = require("path"), src = path.join(__dirname, "../extension"), www = path.join(__dirname, "www");
const { version } = JSON.parse(fs.readFileSync(path.join(src, "manifest.json"), "utf8")), repo = process.env.GITHUB_REPOSITORY || "";
fs.rmSync(www, { recursive: true, force: true }); fs.cpSync(src, www, { recursive: true });
for (const f of ["manifest.json", "README.txt", "popup.html", "popup.js", "page.js"]) fs.rmSync(path.join(www, f), { force: true });
fs.writeFileSync(path.join(www, "build.js"), `"use strict";\nglobalThis.RIG_BUILD = { version: "${version}", repo: "${repo}", phone: true };\n`);
fs.copyFileSync(path.join(__dirname, "phone.js"), path.join(www, "phone.js"));
// The phone bridge has to be in place before the shared scripts start, and the app opens straight on the dashboard.
const dash = path.join(www, "dashboard.html");
let html = fs.readFileSync(dash, "utf8");
if (!html.includes('<script src="config.js">')) throw new Error("dashboard.html changed: config.js not found");
// Draw under the phone's status bar and home bar, and keep the top bar and tabs clear of them (see style.css).
html = html.replace(/<meta name="viewport" content="([^"]*)">/, (m, c) => `<meta name="viewport" content="${c.includes("viewport-fit") ? c : c + ", viewport-fit=cover"}">`);
html = html.replace('<script src="config.js">', '<script src="cordova.js"></script><script src="phone.js"></script><script src="config.js">');
fs.writeFileSync(dash, html); fs.renameSync(dash, path.join(www, "index.html"));
const p = path.join(__dirname, "package.json"), pkg = JSON.parse(fs.readFileSync(p, "utf8")); pkg.version = version; fs.writeFileSync(p, JSON.stringify(pkg, null, 1) + "\n");
console.log(`Rig Stats ${version} for phones${repo ? " (" + repo + ")" : ""}`);
