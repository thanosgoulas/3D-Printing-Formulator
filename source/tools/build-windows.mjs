// Builds the Windows release from source, in one go:
//   1. builds the app (app/ → one self-contained index.html)
//   2. wraps it with Neutralinojs (desktop/ → a single .exe with everything embedded)
//   3. adds the icon and version details, and zips it
// Run from the repository root:  node source/tools/build-windows.mjs
// Needs Node.js 20 or newer and an internet connection the first time (npm packages, Neutralinojs binaries).
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."); // the source folder
const run = (cmd, cwd) => { console.log(`\n> ${cmd}   (in ${path.relative(root, cwd) || "."})`); execSync(cmd, { cwd, stdio: "inherit" }); };
const app = path.join(root, "app"), desktop = path.join(root, "desktop"), tools = path.join(root, "tools");
const version = JSON.parse(fs.readFileSync(path.join(app, "package.json"), "utf8")).version;
const [maj, min] = version.split(".");

// 1. The app
run("npm ci", app);
run("npm run typecheck", app);
run("npm run build", app);
fs.copyFileSync(path.join(app, "dist", "index.html"), path.join(desktop, "resources", "index.html"));

// 2. The Windows wrapper
run("npm ci", desktop);
if (!fs.existsSync(path.join(desktop, "bin", "neutralino-win_x64.exe"))) run("npx neu update", desktop);
run("npx neu build --release --embed-resources --clean", desktop);

// 3. Icon, version details, zip
run("npm ci", tools);
const out = path.join(root, "..", "release"); fs.mkdirSync(out, { recursive: true });
const exeName = `3D Printing Formulator ${maj}.${min}.exe`, zipName = `3D Printing Formulator v${maj}.${min}.zip`;
const exe = path.join(out, exeName);
fs.copyFileSync(path.join(desktop, "dist", "3D-Printing-Formulator", "3D-Printing-Formulator-win_x64.exe"), exe);
run(`node set-exe-info.mjs "${exe}" "${path.join(desktop, "icon.ico")}" ${version}`, tools);
const zip = path.join(out, zipName); fs.rmSync(zip, { force: true });
try {
  if (process.platform === "win32") run(`powershell -NoProfile -Command "Compress-Archive -LiteralPath '${exe}' -DestinationPath '${zip}'"`, out);
  else run(`zip -q -X "${zipName}" "${exeName}"`, out);
} catch { console.warn("Could not create the zip; the .exe is ready on its own."); }
console.log(`\nDone. Release files are in ${path.relative(root, out)}/`);
