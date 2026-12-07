// Desktop bridge for The 3D Printing Formulator 2.0 (Neutralino build).
// Gives the page native Save/Open dialogs, opens links in the user's own apps,
// and lets the page offer to save before the window closes.
(function () {
  var listeners = [], resolveReady, rejectReady;
  var ready = new Promise(function (res, rej) { resolveReady = res; rejectReady = rej; });
  ready.catch(function () {});
  // Never leave Save/Open hanging if the native helper doesn't answer.
  var failed = false;
  function fail(e) {
    rejectReady(e);
    if (!failed) { failed = true; try { window.dispatchEvent(new Event("formulator-native-failed")); } catch (x) {} }
  }
  ready.then(function () { failed = true; }, function () {}); // once connected, a late timer can't report failure
  setTimeout(function () { fail(new Error("The app's file helper did not start. Close and reopen the app.")); }, 15000);
  function ext(n) { var m = /\.([a-z0-9]+)$/i.exec(n); return m ? m[1].toLowerCase() : ""; }
  var KINDS = {
    pdf: { name: "PDF report", extensions: ["pdf"] },
    "3dpf": { name: "Formulator recipe", extensions: ["3dpf"] },
    "3dpfdb": { name: "Formulator materials database", extensions: ["3dpfdb"] },
    recipe: { name: "Formulator recipe", extensions: ["3dpf", "json"] },
    database: { name: "Formulator materials database", extensions: ["3dpfdb", "json"] }
  };
  function filterFor(e) { return [KINDS[e] || { name: e.toUpperCase() + " file", extensions: [e] }]; }

  // The app's own data lives as plain files in %APPDATA%\3DPF (the same folder Neutralino uses for the window position).
  var dirP = null;
  function dataDir() {
    if (!dirP) dirP = ready.then(function () { return Neutralino.os.getEnv("APPDATA"); }).then(function (a) {
      if (!a) throw new Error("APPDATA not found");
      var d = a + "\\3DPF";
      return Neutralino.filesystem.createDirectory(d).catch(function () {}).then(function () { return d; });
    });
    return dirP;
  }
  var writing = {}, queued = {}, pending = 0, idle = [];
  function settle() { if (!pending) { var w = idle; idle = []; w.forEach(function (f) { f(); }); } }
  function writeNow(name, text) {
    pending++; writing[name] = true;
    dataDir().then(function (d) {
      var dest = d + "\\" + name, tmp = dest + ".saving";
      // write a temporary copy first, then swap it in, so a crash never leaves a half-written file
      return Neutralino.filesystem.writeFile(tmp, text)
        .then(function () { return Neutralino.filesystem.move(tmp, dest); })
        .catch(function () { return Neutralino.filesystem.writeFile(dest, text).then(function () { return Neutralino.filesystem.remove(tmp).catch(function () {}); }); });
    }).catch(function () {}).then(function () {
      writing[name] = false; pending--;
      if (queued[name] !== undefined) { var q = queued[name]; delete queued[name]; writeNow(name, q); }
      settle();
    });
  }

  window.formulatorNative = {
    saveFile: function (o) {
      return ready.then(function () {
        var e = ext(o.defaultName);
        return Neutralino.os.getPath("documents").catch(function () { return ""; }).then(function (docs) {
          return Neutralino.os.showSaveDialog("Save", { defaultPath: docs ? docs + "/" + o.defaultName : o.defaultName, filters: filterFor(e) });
        }).then(function (p) {
          if (!p) return { status: "cancelled" };
          if (e && !p.toLowerCase().endsWith("." + e)) p += "." + e;
          return Neutralino.filesystem.writeBinaryFile(p, o.data).then(function () { return { status: "saved", path: p }; });
        });
      });
    },
    openFile: function (kind) {
      return ready.then(function () {
        return Neutralino.os.showOpenDialog("Open", { filters: filterFor(kind || "recipe"), multiSelections: false });
      }).then(function (paths) {
        var p = paths && paths[0]; if (!p) return null;
        return Neutralino.filesystem.readFile(p).then(function (text) { return { name: p.split(/[\\/]/).pop(), text: text }; });
      });
    },
    // Version 1.1 kept its materials in %APPDATA%\3DPrintingFormulator\3dpformulator_materialsdatabase.json
    readOldDb: function () {
      return ready.then(function () { return Neutralino.os.getEnv("APPDATA"); }).then(function (appdata) {
        if (!appdata) return null;
        return Neutralino.filesystem.readFile(appdata + "\\3DPrintingFormulator\\3dpformulator_materialsdatabase.json").catch(function () { return null; });
      }).catch(function () { return null; });
    },
    // Read all of the app's data files at start-up: { "materials.3dpfdb": "...", ... } (missing files are left out)
    storeRead: function (names) {
      return dataDir().then(function (d) {
        var out = {};
        return Promise.all(names.map(function (n) {
          return Neutralino.filesystem.readFile(d + "\\" + n).then(function (t) { out[n] = t; }).catch(function () {});
        })).then(function () { return out; });
      });
    },
    // Save one data file. Writes are queued per file, and never overlap.
    storeWrite: function (name, text) { if (writing[name]) queued[name] = text; else writeNow(name, text); },
    dataFolder: function () { return dataDir(); },
    onMenu: function (cb) { listeners.push(cb); },
    // Close the app once every data file has been written.
    confirmClose: function () {
      var done = false; function exit() { if (!done) { done = true; Neutralino.app.exit(); } }
      if (!pending) exit(); else { idle.push(exit); setTimeout(exit, 3000); }
    }
  };

  function askClose() {
    // The page offers to save unsaved work, then calls confirmClose. No page listener → close straight away.
    if (!listeners.length) { Neutralino.app.exit(); return; }
    listeners.forEach(function (cb) { cb("close-request"); });
  }

  // If the connection to the app's native side fails, Neutralino replaces the page with a technical error
  // (e.g. NE_CL_IVCTOKN). Show a plain explanation instead.
  function friendlyError() {
    var mo = new MutationObserver(function () {
      var c = document.body && document.body.querySelector(":scope > div > code");
      if (!c || !/^NE_/.test(c.textContent || "")) return;
      mo.disconnect();
      var code = c.textContent;
      document.body.innerHTML = '<div style="font:16px Segoe UI,system-ui,sans-serif;max-width:34rem;margin:15vh auto;padding:0 1.5rem;color:#222;line-height:1.5">' +
        '<h2 style="font-size:1.3rem;margin:0 0 .6rem">The 3D Printing Formulator could not start properly</h2>' +
        '<p style="margin:0 0 .8rem">Please close this window and open the app again. If it keeps happening, restart the computer.</p>' +
        '<p style="margin:0 0 .8rem">If the window will not close, press Ctrl+Shift+Esc to open Task Manager and end <b>3D Printing Formulator</b>.</p>' +
        '<p style="margin:0;color:#777;font-size:.85rem">Technical detail: ' + code + '</p></div>';
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
    ready.then(function () { mo.disconnect(); }, function () {}); // connected: nothing to watch for
  }

  function start() {
    friendlyError();
    if (!window.Neutralino || !window.NL_PORT) { setTimeout(function () { fail(new Error("The app's file helper is missing. Close and reopen the app.")); }, 1500); return; }
    try { Neutralino.init(); } catch (e) { setTimeout(function () { fail(e); }, 1500); return; }
    Neutralino.events.on("ready", function () { resolveReady(); });
    Neutralino.events.on("windowClose", askClose);
    // This is an app, not a web browser: no reload/back/find shortcuts and no browser right-click menu
    // (a reload would disconnect the file helper). Text boxes keep their normal Cut/Copy/Paste menu.
    document.addEventListener("keydown", function (ev) {
      var k = (ev.key || "").toLowerCase(), c = ev.ctrlKey || ev.metaKey;
      if (k === "f5" || k === "browserrefresh" || k === "browserback" || k === "browserforward" || k === "f3" || k === "f7" ||
          (c && (k === "r" || k === "f" || k === "g" || k === "j" || k === "u" || k === "h" || k === "l")) ||
          (ev.altKey && (k === "arrowleft" || k === "arrowright" || k === "home"))) { ev.preventDefault(); }
    }, true);
    document.addEventListener("contextmenu", function (ev) {
      var t = ev.target;
      if (!(t && t.closest && t.closest("input, textarea, [contenteditable=true]"))) ev.preventDefault();
    }, true);
    document.addEventListener("click", function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
      if (a && /^(https?:|mailto:)/i.test(a.href)) { ev.preventDefault(); Neutralino.os.open(a.href); }
    }, true);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
