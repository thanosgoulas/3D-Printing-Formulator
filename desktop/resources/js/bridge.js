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
  function filterFor(e) { return [{ name: e === "pdf" ? "PDF report" : e === "json" ? "Recipe or database (JSON)" : e.toUpperCase(), extensions: [e] }]; }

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
    openFile: function () {
      return ready.then(function () {
        return Neutralino.os.showOpenDialog("Open", { filters: filterFor("json"), multiSelections: false });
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
    onMenu: function (cb) { listeners.push(cb); },
    confirmClose: function () { Neutralino.app.exit(); }
  };

  function askClose() {
    // The page offers to save unsaved work, then calls confirmClose. No page listener → close straight away.
    if (!listeners.length) { Neutralino.app.exit(); return; }
    listeners.forEach(function (cb) { cb("close-request"); });
  }

  function start() {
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
