"use strict";
// Runs after npm install: puts Rig Stats' portable launcher (build/portable.nsi) in place of electron-builder's, which
// unpacks the whole app into Temp on every launch. The build stops if electron-builder's layout has changed.
const fs = require("fs"), path = require("path");
const target = path.join(__dirname, "node_modules/app-builder-lib/templates/nsis/portable.nsi");
if (!fs.existsSync(target)) { console.error("portable.js: electron-builder's portable.nsi wasn't found, so the fast launcher can't be used"); process.exit(1); }
fs.copyFileSync(path.join(__dirname, "build/portable.nsi"), target);
console.log("Rig Stats portable launcher in place");
