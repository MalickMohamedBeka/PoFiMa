// dist/ : le site. windows/app/index.html : la même application en un seul fichier.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import fs from "node:fs";

const { outputFiles: [sortie] } = await build({
  entryPoints: ["src/app.jsx"], bundle: true, minify: true, write: false, jsx: "automatic", target: "es2020",
  loader: { ".b64": "text" }, define: { "process.env.NODE_ENV": '"production"' }, external: ["html2canvas", "dompurify", "canvg"],
});
const js = sortie.text, css = fs.readFileSync("src/style.css", "utf8");
const police = (src) => `@font-face{font-family:"Archivo";src:url(${src}) format("woff2");font-weight:100 900;font-stretch:62% 125%;font-display:swap}\n`;

fs.rmSync("dist", { recursive: true, force: true });
fs.cpSync("public", "dist", { recursive: true });
fs.writeFileSync("dist/app.js", js);
fs.writeFileSync("dist/style.css", police("archivo.woff2") + css);
const version = createHash("sha1").update(js + css + fs.readFileSync("dist/index.html")).digest("hex").slice(0, 10);
fs.writeFileSync("dist/sw.js", fs.readFileSync("public/sw.js", "utf8").replace("VERSION", version));

const woff = fs.readFileSync("public/archivo.woff2").toString("base64");
const recherche = "PoFiMa, minuteur Pomodoro pour lire un article scientifique en trois phases : survoler, lire, critiquer. Une feuille se surligne au fil du temps, un sablier s'écoule, et une fiche de lecture en PDF sort à la fin. Mode chrono, plein écran, durées réglables. Pomodoro timer, focus timer, reading notes.";
fs.writeFileSync("windows/app/index.html", `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PoFiMa</title><link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${fs.readFileSync("public/icons/pofima.svg").toString("base64")}"><meta name="claude:search" content="${recherche}"><style>${police(`data:font/woff2;base64,${woff}`)}${css}</style></head><body><div id="racine"></div><script>${js.replaceAll("</script", "<\\/script")}</script></body></html>`);
console.log(`PoFiMa ${version} : dist/ prêt`);
