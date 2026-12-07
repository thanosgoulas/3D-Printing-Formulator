// Puts the app icon and version details into the Windows .exe (what Explorer shows under Properties → Details).
// Usage: node set-exe-info.mjs <path to exe> <icon.ico> <version, e.g. 2.0.0>
import * as ResEdit from "resedit";
import * as PELibrary from "pe-library";
import fs from "node:fs";
import path from "node:path";

const [exePath, icoPath, version = "2.0.0"] = process.argv.slice(2);
if (!exePath || !icoPath) { console.error("Usage: node set-exe-info.mjs <exe> <icon.ico> [version]"); process.exit(1); }
const [maj = 0, min = 0, pat = 0] = version.split(".").map(Number);

const exe = PELibrary.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
const res = PELibrary.NtExecutableResource.from(exe);
const ico = ResEdit.Data.IconFile.from(fs.readFileSync(icoPath));
const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
const id = groups.length ? groups[0].id : 1, lang = groups.length ? groups[0].lang : 1033;
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, id, lang, ico.icons.map(i => i.data));

const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0] ?? ResEdit.Resource.VersionInfo.createEmpty();
vi.setStringValues({ lang: 1033, codepage: 1200 }, {
  ProductName: "The 3D Printing Formulator",
  FileDescription: `The 3D Printing Formulator ${maj}.${min}`,
  CompanyName: "Dr Athanasios (Thanos) Goulas",
  LegalCopyright: "Copyright (c) 2026 Dr Athanasios (Thanos) Goulas. All rights reserved.",
  OriginalFilename: path.basename(exePath),
  ProductVersion: version, FileVersion: version,
});
vi.setFileVersion(maj, min, pat, 0, 1033); vi.setProductVersion(maj, min, pat, 0, 1033);
vi.outputToResourceEntries(res.entries);
res.outputResource(exe);
fs.writeFileSync(exePath, Buffer.from(exe.generate()));
console.log(`Icon and version ${version} written to ${exePath}`);
