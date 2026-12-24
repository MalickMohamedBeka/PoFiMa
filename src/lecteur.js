// Moteur PDF de PoFiMa, chargé seulement quand on ouvre un article.
// Tout se passe sur l'appareil : le fichier n'est envoyé nulle part.
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.min.mjs";
import { PDFDocument, PDFHexString, PDFName, PDFString, StandardFonts, concatTransformationMatrix, popGraphicsState, pushGraphicsState, rgb } from "@cantoo/pdf-lib";
import OUVRIER from "texte:pdfjs-dist/legacy/build/pdf.worker.min.mjs";
import RESSOURCES from "ressources:pdfjs";
import EXEMPLE from "./exemple.b64";
import { MARQUEURS, encadre, teinte, trait } from "./marqueurs.js";
import { plat, simple } from "./mots.js";
import { ARC, CORAIL, MARINE, NOM, PAGE } from "./marque.js";

pdfjs.GlobalWorkerOptions.workerPort = new Worker(URL.createObjectURL(new Blob([OUVRIER], { type: "text/javascript" })), { type: "module" });

const octets = (b64) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
// Polices et décodeurs d'images embarqués : l'ouverture marche sans connexion
class Reserve {
  async fetch({ filename }) { if (!RESSOURCES[filename]) throw new Error(`Ressource absente : ${filename}`); return octets(RESSOURCES[filename]); }
}
let ouverte;
// Mots de l'article : ils disent si « robot- / assisted », coupé en fin de ligne, garde son trait d'union
let lexique = new Set();
async function apprendre(doc) {
  const m = lexique = new Set();
  try { for (let n = 1; n <= Math.min(30, doc.numPages) && m === lexique; n++) {
    const { items } = await (await doc.getPage(n)).getTextContent();
    for (const w of items.map((i) => i.str + (i.hasEOL ? "\n" : "")).join("").toLowerCase().replace(/[-\u00ad\u2010]\s*\n/g, "\n~").match(/~?\p{L}+(?:-\p{L}+)*/gu) || []) if (w[0] !== "~") m.add(w);
  } } catch {}
}
function recoller(tout, a, b) {
  const x = a.toLowerCase(), y = b.toLowerCase();
  if (lexique.has(x + y)) return a + b; if (lexique.has(`${x}-${y}`)) return `${a}-${b}`;
  return x.length > 3 && y.length > 3 && lexique.has(x) && lexique.has(y) ? `${a}-${b}` : a + b;
}
export async function ouvrir(donnees) {
  const tache = pdfjs.getDocument({ data: donnees.slice(), BinaryDataFactory: Reserve, useWorkerFetch: false, standardFontDataUrl: "x/", wasmUrl: "x/", isEvalSupported: false });
  try {
    const doc = await tache.promise, ancienne = ouverte; ouverte = tache;
    ancienne?.destroy().catch(() => {}); // un seul article à la fois : l'ancien ne reste pas en mémoire
    apprendre(doc); return doc;
  } catch (x) { tache.destroy().catch(() => {}); throw x; }
}
export const exemple = () => octets(EXEMPLE);
export const { TextLayer } = pdfjs;

const LIG = { "ﬀ": "ff", "ﬁ": "fi", "ﬂ": "fl", "ﬃ": "ffi", "ﬄ": "ffl", "ﬅ": "st", "ﬆ": "st" };
export const nettoyer = (t) => t.replace(/[ﬀ-ﬆ]/g, (c) => LIG[c]).replace(/[\ufb50-\ufbff\ufe70-\ufefc]/g, (c) => c.normalize("NFKC")).replace(/(\p{L}*\p{Ll})[-\u00ad\u2010]\s*\n\s*(\p{Ll}+)/gu, recoller).replace(/([\p{L}\d])-\s*\n\s*(?=[\p{L}\d])/gu, "$1-").replace(/\u00ad/g, "").replace(/\s+/g, " ").trim();

/* ---------- Recherche dans l'article ---------- */
let index = { doc: null, pages: [] };
// Texte aplati d'une page ; chaque lettre garde le morceau d'où elle vient. Une page est lue une seule fois
async function lirePage(doc, n) {
  if (index.doc !== doc) index = { doc, pages: [] };
  if (index.pages[n]) return index.pages[n];
  const { items, styles } = await (await doc.getPage(n)).getTextContent(), ou = []; let t = "";
  const blanc = (k, i) => { if (t && !t.endsWith(" ")) { t += " "; ou.push([k, i]); } };
  items.forEach((it, k) => {
    [...it.str].forEach((c, i) => { if (/\s/.test(c)) return blanc(k, i); if (/[-\u00ad\u2010-\u2015]/.test(c)) return; for (const z of plat(c)) { t += z; ou.push([k, i]); } });
    if (it.hasEOL && !/[-\u00ad\u2010]\s*$/.test(it.str)) blanc(k, it.str.length);
  });
  return index.pages[n] = { t, ou, items: items.map((i) => ({ s: i.str, f: styles[i.fontName]?.fontFamily || "serif", m: i.transform, l: i.width })) };
}
let regle;
// Part de la ligne occupée par ses premières lettres : un « i » est plus étroit qu'un « m »
function part({ s, f }, k) { regle ||= document.createElement("canvas").getContext("2d"); regle.font = `100px ${f}`; const l = [...s], tout = regle.measureText(s).width; return tout ? regle.measureText(l.slice(0, k).join("")).width / tout : k / l.length; }
export async function chercher(doc, demande, fini = () => false) {
  const r = await passer(doc, simple(demande), fini, false); if (!r || r.trouves.length || !r.texte) return r;
  const colle = simple(demande).replace(/ /g, ""); // « robot assisted » trouve aussi « robot-assisted »
  return colle.length > 4 ? passer(doc, colle, fini, true) : r;
}
// Un mot à moitié en gras arrive en deux morceaux : un seul cadre par ligne
function reunir(l) {
  const r = []; for (const q of l) {
    const d = q[4], p = r[r.length - 1], [a, b, c, e] = d ? [0, 1, 2, 3] : [1, 0, 3, 2]; // d : ligne horizontale ; sinon, page tournée
    if (p && p[4] === d && Math.min(p[e], q[e]) - Math.max(p[b], q[b]) > 0.5 * Math.min(p[e] - p[b], q[e] - q[b]) && q[a] < p[c] + q[5] * 0.6 && q[c] > p[a] - q[5] * 0.6) { for (const k of [0, 1]) p[k] = Math.min(p[k], q[k]); for (const k of [2, 3]) p[k] = Math.max(p[k], q[k]); }
    else r.push([...q]);
  }
  return r.map((q) => q.slice(0, 4));
}
async function passer(doc, q, fini, serre) {
  const trouves = []; let texte = false; if (!q) return { trouves, texte: true };
  for (let n = 1; n <= doc.numPages && trouves.length < 500; n++) {
    let p = await lirePage(doc, n).catch(() => null); if (!p) continue; if (serre) p = { items: p.items, t: p.t.replace(/ /g, ""), ou: p.ou.filter((_, i) => p.t[i] !== " ") }; if (fini()) return null; if (p.t.trim()) texte = true;
    for (let a = p.t.indexOf(q); a >= 0 && trouves.length < 500; a = p.t.indexOf(q, a + q.length)) {
      const morceaux = new Map(); for (const [k, i] of p.ou.slice(a, a + q.length)) { const x = morceaux.get(k); if (x) x[1] = i + 1; else morceaux.set(k, [i, i + 1]); }
      const rects = []; for (const [k, [de, au]] of morceaux) {
        const it = p.items[k], { m, l } = it, total = [...it.s].length; if (!total || !l || de >= total) continue;
        // Le morceau occupe une part de la ligne, dans le sens de l'écriture
        const e = Math.hypot(m[0], m[1]) || 1, u = [m[0] / e, m[1] / e], h = Math.hypot(m[2], m[3]), v = [m[2] / (h || 1), m[3] / (h || 1)], A = l * part(it, de), B = l * part(it, Math.min(au, total));
        const c = [[A, -0.22 * h], [B, -0.22 * h], [A, 0.82 * h], [B, 0.82 * h]].map(([x, y]) => [m[4] + u[0] * x + v[0] * y, m[5] + u[1] * x + v[1] * y]);
        rects.push([Math.min(...c.map((z) => z[0])), Math.min(...c.map((z) => z[1])), Math.max(...c.map((z) => z[0])), Math.max(...c.map((z) => z[1])), Math.abs(m[0]) >= Math.abs(m[1]) ? 1 : 0, h]);
      }
      if (rects.length) trouves.push({ page: n, rects: reunir(rects) });
    }
  }
  return { trouves, texte };
}

/* ---------- Image d'une zone encadrée, pour la fiche ---------- */
export async function decouper(doc, [n, ...r]) {
  const page = await doc.getPage(n), un = page.getViewport({ scale: 1 }), coins = [un.convertToViewportPoint(r[0], r[1]), un.convertToViewportPoint(r[2], r[3])];
  const g = Math.max(0, Math.min(coins[0][0], coins[1][0])), h = Math.max(0, Math.min(coins[0][1], coins[1][1])), l = Math.min(un.width, Math.max(coins[0][0], coins[1][0])) - g, H = Math.min(un.height, Math.max(coins[0][1], coins[1][1])) - h;
  if (l < 4 || H < 4) return null;
  const k = Math.min(3, 1500 / Math.max(l, H)), c = document.createElement("canvas"); c.width = Math.round(l * k); c.height = Math.round(H * k);
  await page.render({ canvas: c, viewport: page.getViewport({ scale: k, offsetX: -g * k, offsetY: -h * k }), background: "#fff" }).promise;
  const image = { url: c.toDataURL("image/jpeg", 0.88), l, h: H }; c.width = c.height = 0; return image;
}

// Titre, auteurs et DOI lus dans le fichier lui-même
export async function reference(doc) {
  const ref = { titre: "", auteurs: "", doi: "" };
  const { info } = await doc.getMetadata().catch(() => ({ info: {} }));
  const bon = (t) => t && t.length > 11 && /\s/.test(t) && !/\.(docx?|dvi|tex|pdf|indd|qxd)\b|^microsoft|^untitled|^sans titre/i.test(t);
  let brut = "";
  for (let n = 1; n <= Math.min(2, doc.numPages); n++) {
    const page = await doc.getPage(n), { items } = await page.getTextContent(), haut = page.getViewport({ scale: 1 }).height;
    brut += items.map((i) => i.str + (i.hasEOL ? "\n" : "")).join("") + "\n";
    if (n > 1) continue;
    // Le titre est presque toujours le plus gros texte du haut de la première page
    const droits = items.filter((i) => i.str.trim() && Math.abs(i.transform[1]) < 0.01 && i.transform[5] > haut * 0.35);
    const corps = droits.map((i) => Math.round(Math.abs(i.transform[3]) * 2) / 2);
    for (const taille of [...new Set(corps)].sort((a, b) => b - a).slice(0, 5)) {
      const t = nettoyer(droits.filter((_, k) => Math.abs(corps[k] - taille) < 0.6).map((i) => i.str).join(" "));
      if (t.length > 11 && t.length < 320 && t.split(" ").length > 2) { ref.titre = t; break; }
    }
  }
  if (bon(info?.Title)) ref.titre = nettoyer(info.Title);
  if (info?.Author && info.Author.length < 400 && /\p{L}{2}/u.test(info.Author) && !/^\(?(admin|user|author|unknown|anonymous|unspecified|owner)\)?$/i.test(info.Author.trim())) ref.auteurs = nettoyer(info.Author.replace(/\s*;\s*/g, ", "));
  ref.doi = (brut.match(/10\.\d{4,9}\/[^\s"<>]+/) || [""])[0].replace(/[.,;)\]]+$/, "");
  return ref;
}

/* ---------- Export : de vraies annotations PDF, modifiables ailleurs ---------- */
const hexa = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
const f = (n) => +n.toFixed(3);
const ENCRE = hexa(MARINE), tourne = (page) => ((page.getRotation().angle % 360) + 360) % 360;
// Partie visible de la page : gauche, bas, largeur, hauteur
const visible = (page) => { const r = page.getCropBox(), k = page.getMediaBox(), g = Math.max(r.x, k.x), b = Math.max(r.y, k.y); return [g, b, Math.min(r.x + r.width, k.x + k.width) - g, Math.min(r.y + r.height, k.y + k.height) - b]; };
// Tracés simples (M, L, H, C, Z en absolu) vers opérateurs PDF
const versPdf = (d) => { let x = 0, y = 0; return [...d.matchAll(/([MLHCZ])([^MLHCZ]*)/g)].map(([, o, v]) => {
  const n = (v.match(/-?[\d.]+/g) || []).map(Number);
  if (o === "Z") return "h";
  if (o === "H") { x = n[0]; return `${x} ${y} l`; }
  [x, y] = n.slice(-2); return `${n.join(" ")} ${{ M: "m", L: "l", C: "c" }[o]}`;
}).join("\n"); };

// Repère de la page telle qu'on la voit, même tournée ou rognée : largeur, hauteur, passage vers le PDF et retour
const repere = (page) => {
  const [g, b, L, H] = visible(page), angle = tourne(page), M = { 90: [0, 1, -1, 0, g + L, b], 180: [-1, 0, 0, -1, g + L, b + H], 270: [0, -1, 1, 0, g, b + H] }[angle] || [1, 0, 0, 1, g, b];
  const vers = (u, v) => [M[0] * u + M[2] * v + M[4], M[1] * u + M[3] * v + M[5]], de = (x, y) => [M[0] * (x - M[4]) + M[1] * (y - M[5]), M[2] * (x - M[4]) + M[3] * (y - M[5])];
  const boite = (f, [a, b, c, d]) => { const [p, q] = f(a, b), [r, s] = f(c, d); return [Math.min(p, r), Math.min(q, s), Math.max(p, r), Math.max(q, s)]; };
  return { M, l: angle % 180 ? H : L, h: angle % 180 ? L : H, vers, versPdf: (r) => boite(vers, r), vue: (r) => boite(de, r) };
};
// Cadres des mots d'une page, pour ne rien poser dessus
async function mots(n, R) {
  try {
    const { items } = await (await (await ouverte.promise).getPage(n)).getTextContent();
    return items.filter((i) => i.str?.trim()).map(({ transform: [a, b, c, d, x, y], width: w, height: h }) => {
      const p = Math.hypot(a, b) || 1, q = Math.hypot(c, d) || 1, k = h || q, A = [a / p, b / p], B = [c / q, d / q], X = [], Y = [];
      for (const [s, t] of [[0, -0.22 * k], [w, -0.22 * k], [0, 0.75 * k], [w, 0.75 * k]]) { X.push(x + A[0] * s + B[0] * t); Y.push(y + A[1] * s + B[1] * t); }
      return R.vue([Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]);
    });
  } catch { return []; }
}

export async function annoter(donnees, marques, { titre, lien, sections, annexe }) {
  const doc = await PDFDocument.load(donnees, { updateMetadata: false, password: "" });
  const { context } = doc, pages = doc.getPages(), maintenant = PDFString.fromDate(new Date());
  // Ni « Contents » ni auteur : Chrome et Edge ouvrent sinon, au survol, un grand carré jaune qui cache le texte. Les notes sont écrites à la fin

  const poser = (page, champs, dessin, boite, etat) => {
    const ap = context.register(context.stream(dessin, { Type: "XObject", Subtype: "Form", BBox: boite, Resources: etat ? { ExtGState: { E: etat } } : {} }));
    const ref = context.register(context.obj({ Type: "Annot", F: 4, Rect: boite, M: maintenant, CreationDate: maintenant, NM: PDFString.of(`pofima-${Math.random().toString(36).slice(2, 12)}`), P: page.ref, AP: { N: ap }, ...champs }));
    page.node.addAnnot(ref);
  };
  const icone = (cle, x, y, t, angle) => {
    // Page tournée : le marqueur reste droit pour le lecteur
    const a = (angle * Math.PI) / 180, C = Math.round(Math.cos(a)), S = Math.round(Math.sin(a)), X = x + t / 2, Y = y + t / 2;
    const m = MARQUEURS[cle], e = t / 24, ops = versPdf, n = ENCRE.map(f).join(" ");
    return [`q ${C} ${S} ${-S} ${C} ${f(X - C * X + S * Y)} ${f(Y - S * X - C * Y)} cm`, `${f(e)} 0 0 ${f(-e)} ${f(x)} ${f(y + t)} cm 1 J 1 j ${n} RG`, `${hexa(m.couleur).map(f).join(" ")} rg 1.5 w`, ops(m.forme), "B",
      m.trait ? `2.2 w\n${ops(m.trait)}\nS` : "", m.plein ? `${n} rg\n${ops(m.plein)}\nf` : "", "Q"].join("\n");
  };

  for (const m of marques) {
    const section = sections.find((s) => s.cle === m.section)?.nom;
    const c = hexa(teinte(m)), s = trait(m) && hexa(trait(m)), E = 1.5;
    for (const n of new Set(m.rects.map((r) => r[0]))) {
      const page = pages[n - 1]; if (!page) continue;
      const R = m.rects.filter((r) => r[0] === n).map((r) => r.slice(1));
      const boite = [Math.min(...R.map((r) => r[0])), Math.min(...R.map((r) => r[1])), Math.max(...R.map((r) => r[2])), Math.max(...R.map((r) => r[3]))].map(f);
      if (encadre(m)) { // marqueur sur une figure : un cadre
        poser(page, { Subtype: "Square", C: c, CA: 1, Subj: PDFHexString.fromText(MARQUEURS[m.marque].nom) }, `${c.map(f).join(" ")} RG 2.4 w\n${R.map(([a, b, x, y]) => `${f(a + 1.2)} ${f(b + 1.2)} ${f(x - a - 2.4)} ${f(y - b - 2.4)} re S`).join("\n")}`, boite);
        continue;
      }
      const dessin = `/E gs ${c.map(f).join(" ")} rg\n${R.map(([a, b, x, y]) => `${f(a)} ${f(b)} ${f(x - a)} ${f(y - b)} re f`).join("\n")}${s ? `\n${s.map(f).join(" ")} rg\n${R.map(([a, b, x, y]) => ({ 90: [x - E, b, E, y - b], 180: [a, y - E, x - a, E], 270: [a, b, E, y - b] }[tourne(page)] || [a, b, x - a, E]).map(f).join(" ") + " re f").join("\n")}` : ""}`;
      poser(page, { Subtype: "Highlight", C: s || c, CA: 1, Subj: PDFHexString.fromText(section || (m.marque && MARQUEURS[m.marque].nom) || "Surlignage"),
        QuadPoints: R.flatMap(([a, b, x, y]) => [a, y, x, y, a, b, x, b].map(f)) }, dessin, boite, { Type: "ExtGState", BM: "Multiply" });
    }
    if (m.marque) {
      const page = pages[m.page - 1]; if (!page) continue;
      const t = 17, [g, B, L, H] = visible(page), x = Math.max(g, Math.min(m.point[0], g + L - t)), y = Math.max(B, Math.min(m.point[1], B + H - t)), b = [x, y, x + t, y + t].map(f);
      poser(page, { Subtype: "Stamp", Name: PDFName.of(`PoFiMa${m.marque}`), Subj: PDFHexString.fromText(MARQUEURS[m.marque].nom) }, icone(m.marque, x, y, t, tourne(page)), b);
    }
  }

  /* Notes : une pastille numérotée près du passage, le texte en clair sur des pages ajoutées à la fin */
  const reperes = new Map(), voir = (n) => { if (!reperes.has(n)) reperes.set(n, repere(pages[n - 1])); return reperes.get(n); };
  // Cadre du marqueur, vu à l'écran et ramené dans la page
  const stampe = (m) => { const v = voir(m.page), q = v.vue([m.point[0], m.point[1], m.point[0] + 17, m.point[1] + 17]), a = Math.max(0, Math.min(q[0], v.l - 17)), b = Math.max(0, Math.min(q[1], v.h - 17)); return [a, b, a + 17, b + 17]; };
  // La pastille suit la dernière ligne ; un marqueur sans texte la porte à son coin
  const fin = (m) => { const n = m.rects.length ? Math.max(...m.rects.map((r) => r[0])) : m.page, r = m.rects.filter((x) => x[0] === n).pop(); return pages[n - 1] && (r || m.point) ? [n, r ? voir(n).vue(r.slice(1)) : stampe(m), !r] : null; };
  const debut = (m) => { const r = m.rects.find((x) => x[0] === m.page); return r ? voir(m.page).vue(r.slice(1)) : stampe(m); };
  const notees = marques.filter((m) => m.note?.trim() && pages[m.page - 1] && fin(m));
  const mm = 72 / 25.4, { l: l0, h: h0 } = voir(1), semblable = l0 > 480 && l0 < 680 && h0 > 700 && h0 < 960;
  const suite = marques.length ? annexe?.({ notes: notees, format: semblable ? [l0 / mm, h0 / mm] : "a4" }) : null;
  if (suite) {
    const source = await PDFDocument.load(suite.octets), ajoutees = await doc.copyPages(source, source.getPageIndices()); ajoutees.forEach((p) => doc.addPage(p));
    const gras = await doc.embedFont(StandardFonts.HelveticaBold), pris = new Map(), R = 4.5, haut = ajoutees[0].getHeight();
    const lier = (page, rect, cible, x, y) => page.node.addAnnot(context.register(context.obj({ Type: "Annot", Subtype: "Link", F: 4, Rect: rect.map(f), Border: [0, 0, 0], Dest: [cible.ref, "XYZ", f(x), f(y), null] })));
    for (const [i, m] of notees.entries()) {
      const [n, q, coin] = fin(m), v = voir(n), page = pages[n - 1], { page: k, y, lien: z } = suite.places[i], note = ajoutees[k - 1];
      if (!pris.has(n)) pris.set(n, [...await mots(n, v), ...marques.filter((x) => x.marque && x.page === n).map((x) => Object.assign(stampe(x), { id: x.id })), [v.l - 52, 6, v.l - 14, 18]]); // le dernier cadre est celui du logo, en bas de page
      const libre = (u, w) => u >= R && u <= v.l - R && !pris.get(n).some((o) => !(coin && o.id === m.id) && u + R > o[0] && u - R < o[2] && w + R - 0.8 > o[1] && w - R + 0.8 < o[3]);
      const w = Math.max(R, Math.min(v.h - R, coin ? q[3] : m.texte ? (q[1] + q[3]) / 2 : q[3] - R)), droite = q[2] + (coin ? 0 : R + 1); let u = null;
      // Au bout de la ligne si la place est libre, sinon dans le blanc le plus proche, à droite ou à gauche
      for (let d = 0; d < v.l && u === null; d++) u = libre(droite + d, w) ? droite + d : libre(q[0] - R - 1 - d, w) ? q[0] - R - 1 - d : null;
      u ??= Math.max(R, Math.min(v.l - R, q[2])); pris.get(n).push([u - R, w - R, u + R, w + R]);
      const t = String(i + 1), taille = [6.2, 5.6, 4][t.length - 1] || 3;
      page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...v.M));
      page.drawCircle({ x: u, y: w, size: R, color: rgb(...ENCRE) });
      page.drawText(t, { x: u - gras.widthOfTextAtSize(t, taille) / 2, y: w - taille * 0.36, size: taille, font: gras, color: rgb(1, 1, 1) });
      page.pushOperators(popGraphicsState());
      lier(page, v.versPdf([u - R - 1, w - R - 1, u + R + 1, w + R + 1]), note, 0, haut - (y - 4) * mm);
      const depart = voir(m.page).vers(0, Math.min(voir(m.page).h, debut(m)[3] + 60));
      lier(note, [z[0] * mm, haut - (z[1] + z[3]) * mm, (z[0] + z[2]) * mm, haut - z[1] * mm], pages[m.page - 1], ...depart);
    }
  }

  // Trace PoFiMa : le logo et le nom, discrets et cliquables, au bas de chaque page
  const police = await doc.embedFont(StandardFonts.Helvetica), corps = 6.5;
  for (const page of doc.getPages()) {
    const { M, l: L, h: H, vers } = repere(page);
    if (L <= 0 || H <= 0) continue;
    const l = police.widthOfTextAtSize(NOM, corps), x = L - l - 16, y = 8, e = 0.0165;
    page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...M));
    const trait = { borderWidth: 40, scale: e, borderLineCap: 1 };
    page.drawSvgPath(PAGE, { ...trait, x: x - 12 - 256 * e, y: y + 8 + 240 * e, borderColor: rgb(...ENCRE) });
    page.drawSvgPath(ARC, { ...trait, x: x - 12 - 256 * e, y: y + 8 + 240 * e, borderColor: rgb(...hexa(CORAIL)) });
    page.drawText(NOM, { x, y: y + 1.5, size: corps, font: police, color: rgb(0.36, 0.4, 0.46) });
    page.pushOperators(popGraphicsState());
    const [x1, y1] = vers(x - 13, y - 1), [x2, y2] = vers(x + l, y + 9);
    page.node.addAnnot(context.register(context.obj({ Type: "Annot", Subtype: "Link", F: 4, Rect: [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)], Border: [0, 0, 0], A: { S: "URI", URI: PDFString.of(lien) } })));
  }
  if (titre && !doc.getTitle()) doc.setTitle(titre);
  doc.setProducer("PoFiMa"); doc.setModificationDate(new Date());
  doc.setSubject([/^\(?unspecified/i.test(doc.getSubject() || "") ? "" : doc.getSubject(), "Annoté avec PoFiMa"].filter((x, i, a) => x && a.indexOf(x) === i).join(" | "));
  return doc.save();
}
