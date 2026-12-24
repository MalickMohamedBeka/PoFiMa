import { execSync } from "node:child_process";
// dist/ : le site. windows/app/index.html : la même application en un seul fichier.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import fs from "node:fs";

// Le moteur PDF embarque son ouvrier, ses polices et ses décodeurs d'images
const embarquer = { name: "embarquer", setup(b) {
  b.onResolve({ filter: /^(texte|ressources):/ }, (a) => ({ path: a.path, namespace: "embarque" }));
  b.onLoad({ filter: /.*/, namespace: "embarque" }, (a) => {
    if (a.path.startsWith("texte:")) return { contents: fs.readFileSync(`node_modules/${a.path.slice(6)}`, "utf8"), loader: "text" };
    const o = {}, r = "node_modules/pdfjs-dist/";
    for (const f of fs.readdirSync(`${r}standard_fonts`)) if (/\.(pfb|ttf)$/.test(f)) o[f] = fs.readFileSync(`${r}standard_fonts/${f}`).toString("base64");
    for (const f of ["jbig2.wasm", "openjpeg.wasm", "qcms_bg.wasm"]) o[f] = fs.readFileSync(`${r}wasm/${f}`).toString("base64");
    return { contents: JSON.stringify(o), loader: "json" };
  });
} };
const { outputFiles: [moteur] } = await build({ entryPoints: ["src/lecteur.js"], bundle: true, minify: true, write: false, format: "iife", globalName: "PoFiMaLecteur", target: "es2022", plugins: [embarquer], loader: { ".b64": "text" }, logOverride: { "empty-import-meta": "silent" } });

const versionMoteur = createHash("sha1").update(moteur.text).digest("hex").slice(0, 10);
const { outputFiles: [sortie] } = await build({
  entryPoints: ["src/app.jsx"], bundle: true, minify: true, write: false, jsx: "automatic", target: "es2020",
  loader: { ".b64": "text" }, define: { "process.env.NODE_ENV": '"production"' }, external: ["html2canvas", "dompurify", "canvg"],
});
const js = sortie.text.replaceAll("VERSION_MOTEUR", versionMoteur), css = fs.readFileSync("src/style.css", "utf8");
const police = (src) => `@font-face{font-family:"Archivo";src:url(${src}) format("woff2");font-weight:100 900;font-stretch:62% 125%;font-display:swap}\n`;

fs.rmSync("dist", { recursive: true, force: true });
fs.cpSync("public", "dist", { recursive: true });
// Le style voyage dans le code : après une mise à jour, l'un ne peut plus être neuf et l'autre ancien
const archivo = police("archivo.woff2");
const version = createHash("sha1").update(js + moteur.text + css + fs.readFileSync("dist/index.html")).digest("hex").slice(0, 10);
// Date du dernier commit : un serveur en retard ne doit pas annoncer une version plus vieille comme neuve
let quand; try { quand = +execSync("git log -1 --format=%ct", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim() || 0; } catch { quand = 0; } quand ||= Math.floor(Date.now() / 1000);
const jsSite = js.replaceAll("VERSION_SITE", version).replaceAll("DATE_SITE", String(quand));
fs.writeFileSync("dist/version.json", JSON.stringify({ v: version, quand }));
fs.writeFileSync("dist/app.js", `document.head.append(Object.assign(document.createElement("style"),{textContent:${JSON.stringify(archivo + css)}}));\n${jsSite}`);
fs.writeFileSync("dist/lecteur.js", moteur.text);
fs.writeFileSync("windows/app/lecteur.js", moteur.text);
fs.copyFileSync("src/trouver-article.mjs", "windows/app/trouver-article.mjs");
fs.cpSync("public/sons", "windows/app/sons", { recursive: true });
fs.writeFileSync("dist/style.css", archivo + css); // encore demandé par les pages ouvertes avant la mise à jour
fs.writeFileSync("dist/sw.js", fs.readFileSync("public/sw.js", "utf8").replace("VERSION_MOTEUR", versionMoteur).replace("VERSION", version));

const woff = fs.readFileSync("public/archivo.woff2").toString("base64");
const recherche = "PoFiMa, minuteur Pomodoro pour lire un article scientifique en trois phases : survoler, lire, critiquer. Une feuille se surligne au fil du temps, un sablier s'écoule, et une fiche de lecture en PDF sort à la fin. Mode chrono, plein écran, durées réglables. Pomodoro timer, focus timer, reading notes.";
fs.writeFileSync("windows/app/index.html", `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PoFiMa</title><link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${fs.readFileSync("public/icons/pofima.svg").toString("base64")}"><meta name="claude:search" content="${recherche}"><style>${police(`data:font/woff2;base64,${woff}`)}${css}</style></head><body><div id="racine"></div><script>${js.replaceAll("</script", "<\\/script")}</script></body></html>`);
console.log(`PoFiMa ${version} : dist/ prêt`);
