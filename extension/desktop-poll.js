"use strict";
// The extension checks rigs from its background worker. The Windows app does it from this page.
if (globalThis.desktop) document.body.append(el("script", { src: "background.js" }));
