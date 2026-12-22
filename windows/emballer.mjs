// Fabrique windows/sortie/PoFiMa, puis l'installateur si makensis est disponible
import { packager } from "@electron/packager";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
process.chdir(path.dirname(new URL(import.meta.url).pathname));
fs.rmSync("sortie", { recursive: true, force: true });
const [d] = await packager({ dir: "app", name: "PoFiMa", platform: "win32", arch: "x64", electronVersion: "45.8.2", out: "sortie", overwrite: true, asar: true, icon: "app/icon.ico", appCopyright: "© 2026 Malick MOHAMED BEKA", win32metadata: { CompanyName: "Malick MOHAMED BEKA", FileDescription: "PoFiMa", ProductName: "PoFiMa" } });
for (const f of fs.readdirSync(path.join(d, "locales"))) if (!/^(fr|en-US)\.pak$/.test(f)) fs.rmSync(path.join(d, "locales", f));
fs.renameSync(d, "sortie/PoFiMa");
fs.mkdirSync("installation", { recursive: true });
const r = spawnSync(process.env.MAKENSIS || "makensis", ["-V2", "-INPUTCHARSET", "UTF8", "installateur.nsi"], { stdio: "inherit" });
console.log(r.error ? "makensis absent : programme prêt dans windows/sortie/PoFiMa" : "Installateur prêt dans windows/installation");
process.exitCode = r.error ? 0 : r.status;
