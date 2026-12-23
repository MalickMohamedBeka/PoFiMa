// Fiche de lecture en PDF (A4), fabriquée sur l'appareil, sans serveur
import { jsPDF } from "jspdf";
import { CERCLE, NOM, point } from "./marque.js";
import { MARQUEURS, TEINTES_SECTION, teinte, trait } from "./marqueurs.js";
import NORMAL from "./plex-400Regular.b64";
import GRAS from "./plex-700Bold.b64";

const MARINE = [30, 43, 61], CORAIL = [253, 80, 81], ENCRE = [22, 26, 40], GRIS = [92, 101, 117], BLEU = [27, 75, 143];
const FEUTRE = { p1: [255, 217, 59], p2: [140, 235, 192], p3: [255, 156, 192] };
const G = 20, L = 170, BAS = 277; // marge gauche, largeur utile, limite basse, en mm

// Signes présents dans la police : français, grec, signes mathématiques courants. Les autres sont remplacés par un équivalent
const HORS = /[^\n\x20-\x7e\xa0-\u017f\u0218-\u021b\u037e\u0384-\u03ce\u1e9e\u2010-\u2015\u2018-\u201a\u201c-\u201e\u2020-\u2022\u2026\u202f-\u2030\u2032-\u2033\u2039-\u203a\u2070\u2074-\u2079\u2080-\u2089\u20ac\u2116\u2122\u2190-\u2193\u2202\u2206\u220f\u2211-\u2212\u2215\u2219-\u221a\u221e\u222b\u2248\u2260\u2264-\u2265]+/gu, VOISINS = { "\u207b": "-", "\u2217": "*", "\u223c": "~", "\u22c5": "·", "\u2a7d": "≤", "\u2a7e": "≥", "\u226a": "<<", "\u226b": ">>", "\u2016": "||", "\u2225": "||", "\u2219": "·", "\u27e8": "<", "\u27e9": ">" };
const proche = (c) => { if (/\p{Cf}|\p{Cc}|\p{Variation_Selector}/u.test(c)) return ""; const k = VOISINS[c] || c.normalize("NFKD").replace(/\p{M}/gu, "").normalize("NFC"); return k.search(HORS) < 0 ? k : "\0"; };
const net = (t) => String(t || "").normalize("NFC").replace(/\r/g, "").replace(/\xad/g, "").replace(/\t/g, " ").replace(/[\u202f\u00a0]/g, " ").replace(HORS, (g) => [...g].map(proche).join("").replace(/\0+/g, "?")).trim();
const enClair = (ms) => { const t = Math.round(ms / 1000), m = Math.floor(t / 60); return m ? `${m} min${t % 60 ? ` ${String(t % 60).padStart(2, "0")} s` : ""}` : `${t} s`; };

const hexa = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
// Feuille commune à la fiche et aux notes : polices, bandeau, pied
function papier(format) {
  const doc = new jsPDF({ unit: "mm", format, compress: true });
  for (const [nom, b, s] of [["n.ttf", NORMAL, "normal"], ["g.ttf", GRAS, "bold"]]) { doc.addFileToVFS(nom, b); doc.addFont(nom, "Plex", s); }
  const police = (taille, gras, c = ENCRE) => { doc.setFont("Plex", gras ? "bold" : "normal"); doc.setFontSize(taille); doc.setTextColor(...c); };
  const pas = (taille, inter = 1.4) => taille * 0.3528 * inter;
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  // Logo : la page puis le cercle du minuteur
  const logo = (gx, gy, e, encre) => {
    const X = (v) => gx + (v - 256) * e, Y = (v) => gy + (v - 240) * e, v = (x, y) => [x * e, y * e];
    doc.setLineCap("round"); doc.setLineJoin("round"); doc.setLineWidth(39 * e); doc.setDrawColor(...encre);
    doc.lines([v(0, -90.3), [...v(-78.5, -53), ...v(-160.5, -88.4), ...v(-271, -88.4)], v(0, 328.6), [...v(105.6, 0), ...v(194.1, 34.1), ...v(271, 88.2)], v(0, -97.5)], X(544), Y(528.7));
    const pts = Array.from({ length: 73 }, (_, k) => point(CERCLE.de - ((CERCLE.de + 360 - CERCLE.a) * k) / 72));
    doc.setDrawColor(...CORAIL); doc.lines(pts.slice(1).map((q, k) => v(q[0] - pts[k][0], q[1] - pts[k][1])), X(pts[0][0]), Y(pts[0][1]));
    doc.setLineCap("butt");
  };
  const entete = (nom, droite) => {
    doc.setFillColor(...MARINE); doc.rect(0, 0, W, 17, "F"); logo(G, 3.4, 0.0185, [255, 255, 255]);
    police(11, true, [255, 255, 255]); doc.text(nom, G + 13, 10.8);
    if (droite) { police(9.5, false, [255, 255, 255]); doc.text(droite, W - G, 10.8, { align: "right" }); }
  };
  const pied = () => { logo(G, 284.4, 0.0085, MARINE); police(8.5, false, GRIS); doc.text(NOM, G + 5.6, 288); doc.link(G - 1, 283.5, 20, 6, { url: "https://pofima.pages.dev" }); };
  return { doc, police, pas, entete, pied, W, H };
}

// Marqueur : forme marine, dessin blanc, comme à l'écran
function dessinerMarqueur(doc, cle, x, y, t) {
  const m = MARQUEURS[cle], e = t / 24, tracer = (d) => { let v = 0; for (const [, o, q] of d.matchAll(/([MLHCZ])([^MLHCZ]*)/g)) {
    const c = (q.match(/-?[\d.]+/g) || []).map(Number);
    if (o === "Z") doc.close(); else if (o === "H") doc.lineTo(x + c[0] * e, y + v * e);
    else { v = c[c.length - 1]; doc[{ M: "moveTo", L: "lineTo", C: "curveTo" }[o]](...c.map((z, i) => (i % 2 ? y : x) + z * e)); }
  } };
  doc.setDrawColor(...MARINE); doc.setFillColor(...MARINE); doc.setLineCap("round"); doc.setLineJoin("round"); doc.setLineWidth(1.5 * e); tracer(m.forme); doc.fillStroke();
  if (m.trait) { doc.setDrawColor(255, 255, 255); doc.setLineWidth(2.4 * e); tracer(m.trait); doc.stroke(); }
  if (m.plein) { doc.setFillColor(255, 255, 255); tracer(m.plein); doc.fill(); }
}
export function creerPdf({ titre, fiche, etat, temps, debut, lecteur, prevu, phases, sections, marques = [], marqueurs = {}, images = {} }) {
  const { doc, police, pas, entete, pied } = papier("a4");
  const d = new Date(debut || Date.now()), nomTitre = net(titre) || "Sans titre";
  const date = d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  doc.setProperties({ title: `Fiche de lecture : ${nomTitre}`, author: net(lecteur), subject: "Fiche de lecture", creator: NOM });
  let y = 0;
  const place = (h) => { if (y + h > BAS) { doc.addPage(); y = 22; } };
  const bloc = (t, taille, gras, c, x = G, w = L, inter = 1.4) => {
    police(taille, gras, c);
    for (const l of doc.splitTextToSize(t, w)) { place(pas(taille, inter)); police(taille, gras, c); y += pas(taille, inter); doc.text(l, x, y - pas(taille, inter) * 0.28); }
  };

  entete("Fiche de lecture", [net(lecteur), date].filter(Boolean).join("  |  "));

  // Référence
  y = 26; bloc(nomTitre, nomTitre.length > 110 ? 16 : 20, true, ENCRE, G, L, 1.22);
  y += 1.5;
  if (net(fiche.auteurs)) bloc(net(fiche.auteurs), 10.5, false, ENCRE);
  const ref = [net(fiche.type), net(fiche.source), net(fiche.annee)].filter(Boolean).join(", ");
  if (ref) bloc(ref, 10.5, false, GRIS);
  if (net(fiche.doi)) {
    const t = net(fiche.doi), m = t.match(/10\.\d{4,9}\/\S+/), lien = /^https?:\/\//.test(t) ? t : m ? `https://doi.org/${m[0]}` : null;
    const y0 = y; bloc(m && !/^https?:/.test(t) ? `DOI : ${m[0]}` : t, 10.5, false, BLEU);
    if (lien && y > y0) doc.link(G, y0, L, y - y0, { url: lien });
  }

  // État, pertinence, temps
  y += 5; place(17);
  doc.setFillColor(241, 244, 248); doc.rect(G, y, L, 16, "F");
  const total = phases.reduce((s, p) => s + temps[p.id], 0);
  [["État", etat], ["Pertinence", null], ["Temps de lecture", enClair(total)]].forEach(([k, v], i) => {
    const x = G + 5 + i * 56; police(8.5, false, GRIS); doc.text(k, x, y + 5.8);
    if (v) { police(11.5, true); doc.text(v, x, y + 11.8); }
    else if (fiche.note) for (let j = 0; j < 5; j++) { doc.setFillColor(...(j < fiche.note ? CORAIL : [203, 210, 220])); doc.circle(x + 1.7 + j * 5, y + 10.3, 1.7, "F"); }
    else { police(11.5, false, GRIS); doc.text("Non notée", x, y + 11.8); }
  });
  y += 16;

  // Idée clé, surlignée comme au feutre
  if (net(fiche.idee)) {
    y += 8; police(14, true);
    const lignes = doc.splitTextToSize(net(fiche.idee), L - 4), h = pas(14, 1.45);
    place(Math.min(lignes.length * h + 6, 60));
    police(9, true, GRIS); doc.text(etat === "Écarté" ? "Raison" : "Idée clé", G, y + 1); y += 3.5;
    for (const l of lignes) {
      place(h); police(14, true); doc.setFillColor(...FEUTRE.p1);
      if (l.trim()) doc.rect(G, y + 0.5, doc.getTextWidth(l) + 4, h - 1, "F");
      doc.text(l, G + 2, y + h * 0.7); y += h;
    }
  }

  // Un passage de l'article : citation, page, puis note personnelle
  const citer = (m, c) => {
    const t = net(m.texte), im = !t && images[m.id];
    if (im) { // figure encadrée : l'image elle-même, à sa taille ou réduite pour tenir
      const k = Math.min(0.3528, (L - 6) / im.l, 95 / im.h), w = im.l * k, h = im.h * k; place(h + 3 + pas(9.5, 1.45));
      if (c) { doc.setFillColor(...c); doc.rect(G + 1, y + 1, 1.2, h, "F"); }
      doc.addImage(im.url, "JPEG", G + 6, y + 1, w, h, undefined, "FAST"); doc.setDrawColor(203, 210, 220); doc.setLineWidth(0.2); doc.rect(G + 6, y + 1, w, h); y += h + 2;
      bloc(`Figure ou zone, p. ${m.page}`, 9.5, false, GRIS, G + 6, L - 6, 1.45); if (net(m.note)) bloc(net(m.note), 10, true, ENCRE, G + 6, L - 6, 1.45); return;
    }
    place(pas(10, 1.45));
    if (c) { doc.setFillColor(...c); doc.circle(G + 2, y + 2.7, 1, "F"); }
    bloc(`${t ? `« ${t} »` : m.rects.length ? "Zone marquée" : "Repère"} (p. ${m.page})`, 10, false, ENCRE, G + 6, L - 6, 1.45);
    if (net(m.note)) bloc(net(m.note), 10, true, ENCRE, G + 6, L - 6, 1.45);
  };

  // Synthèse
  for (const s of sections) {
    const t = net(fiche[s.cle]), cites = marques.filter((m) => m.section === s.cle).sort((a, b) => a.page - b.page); if (!t && !cites.length) continue;
    y += 7; place(7 + pas(10.5, 1.5) * 2);
    police(12.5, true); const { fond, trait } = TEINTES_SECTION[s.cle], large = doc.getTextWidth(s.nom) + 3;
    doc.setFillColor(...hexa(fond)); doc.rect(G, y + 0.6, large, 6, "F"); doc.setFillColor(...hexa(trait)); doc.rect(G, y + 6.6, large, 0.6, "F"); doc.text(s.nom, G + 1.5, y + 5); y += 9;
    if (t) bloc(t, 10.5, false, ENCRE, G, L, 1.5);
    cites.forEach((m, i) => { y += i || t ? 2 : 0; citer(m, hexa(trait)); });
  }
  // Points marqués dans l'article, regroupés par marqueur
  const points = marques.filter((m) => m.marque && !m.section).sort((a, b) => a.page - b.page);
  if (points.length) {
    y += 8; place(24); police(12.5, true); doc.text("Points marqués", G, y + 5); y += 7;
    for (const [cle, k] of Object.entries(marqueurs)) {
      const l = points.filter((m) => m.marque === cle); if (!l.length) continue;
      y += 3; place(16); dessinerMarqueur(doc, cle, G - 0.4, y + 0.2, 4.8);
      police(10.5, true); doc.text(k.nom, G + 6, y + 3.8); y += 6;
      l.forEach((m) => { citer(m, null); y += 1.2; });
    }
  }
  // Passages surlignés sans section : ils comptent aussi
  const libres = marques.filter((m) => !m.section && !m.marque).sort((a, b) => a.page - b.page);
  if (libres.length) {
    y += 8; place(24); police(12.5, true); doc.text("Autres passages surlignés", G, y + 5); y += 8;
    libres.forEach((m) => { citer(m, hexa(teinte(m))); y += 1.6; });
  }
  if (net(fiche.mots)) { y += 6; place(6); bloc(`Mots-clés : ${net(fiche.mots)}`, 10, false, GRIS); }

  // Bilan du temps : réel, prévu, écart
  if (total > 0) {
    const lignes = phases.filter((p) => temps[p.id] > 0), h = 7;
    y += 8; place(14 + (lignes.length + 1) * h);
    police(12.5, true); doc.text("Bilan du temps", G, y + 5); y += 9;
    const X = [G + 2, G + 88, G + 122, G + 166], cale = { align: "right" };
    police(9, false, GRIS); ["Réel", "Prévu", "Écart"].forEach((t, i) => doc.text(t, X[i + 1], y + 3, cale)); y += 5;
    const max = Math.max(...lignes.map((p) => temps[p.id]));
    for (const p of lignes) {
      const ecart = Math.round((temps[p.id] - prevu[p.id] * 60000) / 60000);
      doc.setDrawColor(221, 226, 232); doc.setLineWidth(0.2); doc.line(G, y, G + L, y);
      doc.setFillColor(...FEUTRE[p.id]); doc.rect(G + 26, y + 2, Math.max(0.6, (36 * temps[p.id]) / max), 3.2, "F");
      police(10, true); doc.text(p.nom, X[0], y + 4.8); doc.text(enClair(temps[p.id]), X[1], y + 4.8, cale);
      police(10, false); doc.text(`${prevu[p.id]} min`, X[2], y + 4.8, cale);
      doc.text(ecart === 0 ? "dans les temps" : `${ecart > 0 ? "+" : "-"}${Math.abs(ecart)} min`, X[3], y + 4.8, cale); y += h;
    }
    doc.line(G, y, G + L, y); police(10, true); doc.text("Lecture", X[0], y + 4.8); doc.text(enClair(total), X[1], y + 4.8, cale);
    if (temps.pause > 0) { police(10, false, GRIS); doc.text(`Pauses : ${enClair(temps.pause)}`, X[3], y + 4.8, cale); }
    y += h;
  }

  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); pied(); police(8.5, false, GRIS); doc.text(`${i} / ${n}`, G + L, 288, { align: "right" }); }
  return new Uint8Array(doc.output("arraybuffer"));
}

/* ---------- Pages ajoutées à la fin de l'article annoté : les notes en clair, puis la légende ---------- */
const manque = (t) => [...t].some((c) => c.search(HORS) >= 0 && proche(c) === "\0");
// Écritures absentes de la police (arabe, émojis…) : dessinées par le navigateur, avec ses propres polices
function peindre(t, taille, large) {
  const k = 4, px = taille * k, toile = document.createElement("canvas"), x = toile.getContext("2d"), police = `${px}px "Segoe UI", system-ui, sans-serif`, max = Math.floor((large / 0.3528) * k), lignes = [];
  x.font = police;
  for (const p of t.split("\n")) { let l = ""; for (const mot of p.split(/\s+/)) { const q = l ? `${l} ${mot}` : mot; if (l && x.measureText(q).width > max) { lignes.push(l); l = mot; } else l = q; } lignes.push(l); }
  const rtl = /^[^\p{L}]*[\u0590-\u08ff\ufb1d-\ufefc]/u.test(t);
  return lignes.map((l) => {
    toile.width = max; toile.height = Math.ceil(px * 1.5); x.font = police; x.fillStyle = `rgb(${ENCRE})`; x.direction = rtl ? "rtl" : "ltr"; x.textAlign = "start"; x.fillText(l, rtl ? max : 0, px * 1.1, max);
    return toile.toDataURL("image/png");
  });
}
// notes : marques annotées, dans l'ordre de leurs numéros. Rend les octets et, pour chaque note, sa page, sa hauteur et le cadre de son lien (mm)
export function creerNotes({ marques, notes, sections, format }) {
  const pointille = (x, y, l) => { doc.setFillColor(...MARINE); for (let i = 0.4; i < l; i += 1.2) doc.circle(x + i, y, 0.24, "F"); }; // passage qui porte seulement un marqueur
  const cles = sections.filter((s) => marques.some((m) => m.section === s.cle)), poses = Object.keys(MARQUEURS).filter((k) => marques.some((m) => m.marque === k));
  if (!notes.length && !cles.length && !poses.length) return null;
  const { doc, police, pas, entete, W, H } = papier(format), D = G + 9, large = W - D - G, places = [];
  entete("Notes de lecture");
  let y = 26; const place = (h) => { if (y + h > H - 20) { doc.addPage(); y = 22; } };
  notes.forEach((m, i) => {
    const nom = [sections.find((s) => s.cle === m.section)?.nom, m.marque && MARQUEURS[m.marque].nom].filter(Boolean).join(", ") || (m.texte ? "Surligné" : "Zone marquée"), p = `p. ${m.page}`;
    place(20); doc.setFillColor(...MARINE); doc.circle(G + 2.6, y + 2.6, 2.6, "F");
    police(i > 98 ? 6 : 8.5, true, [255, 255, 255]); doc.text(String(i + 1), G + 2.6, y + 2.7, { align: "center", baseline: "middle" });
    police(11, true); doc.text(nom, D, y + 4); police(10.5, true, BLEU); doc.text(p, W - G, y + 4, { align: "right" });
    const l = doc.getTextWidth(p); places.push({ page: doc.getNumberOfPages(), y, lien: [W - G - l - 1, y, l + 2, 6] }); y += 7.5;
    const t = net(m.texte);
    if (manque(m.texte || "") && typeof document !== "undefined") { for (const img of peindre(m.texte, 9.5, large - 3)) {
      place(5.4); if (teinte(m)) { doc.setFillColor(...hexa(teinte(m))); doc.rect(D, y, large, 4.7, "F"); } else pointille(D, y + 4.6, large);
      if (trait(m)) { doc.setFillColor(...hexa(trait(m))); doc.rect(D, y + 4.2, large, 0.5, "F"); }
      doc.addImage(img, "PNG", D + 1.5, y - 0.2, large - 3, 9.5 * 1.5 * 0.3528, undefined, "FAST"); y += 5.4;
    } y += 1; }
    else if (t) { police(9.5, false); for (const q of doc.splitTextToSize(t, large - 3)) {
      place(5.4); police(9.5, false); const w = doc.getTextWidth(q) + 3; if (teinte(m)) { doc.setFillColor(...hexa(teinte(m))); doc.rect(D, y, w, 4.7, "F"); } else pointille(D, y + 4.6, w);
      if (trait(m)) { doc.setFillColor(...hexa(trait(m))); doc.rect(D, y + 4.2, w, 0.5, "F"); }
      doc.text(q, D + 1.5, y + 3.4); y += 5.4;
    } y += 1; }
    const h = pas(10.5, 1.45), note = m.note.trim();
    if (manque(note) && typeof document !== "undefined") for (const img of peindre(note, 10.5, large)) { place(h); doc.addImage(img, "PNG", D, y, large, 10.5 * 1.5 * 0.3528, undefined, "FAST"); y += h; }
    else { police(10.5, false); for (const q of doc.splitTextToSize(net(note), large)) { place(h); police(10.5, false); doc.text(q, D, y + h * 0.72); y += h; } }
    y += 6;
  });
  // Légende : seulement ce qui a servi
  if (cles.length + poses.length) {
    const colonne = (W - 2 * G) / 2, n = Math.ceil(cles.length / 2) + Math.ceil(poses.length / 2);
    place(12 + n * 6.5); if (notes.length) { doc.setDrawColor(221, 226, 232); doc.setLineWidth(0.2); doc.line(G, y, W - G, y); y += 4; }
    police(9.5, true, GRIS); doc.text("Légende", G, y + 3.5); y += 7;
    const ranger = (l, dessin) => l.forEach((k, i) => { const x = G + (i % 2) * colonne; dessin(k, x); police(9.5, false); doc.text(k.nom || MARQUEURS[k].nom, x + 9, y + 3.6); if (i % 2 || i === l.length - 1) y += 6.5; });
    ranger(cles, (s, x) => { const { fond, trait: c } = TEINTES_SECTION[s.cle]; doc.setFillColor(...hexa(fond)); doc.rect(x, y, 6, 4.6, "F"); doc.setFillColor(...hexa(c)); doc.rect(x, y + 4.1, 6, 0.6, "F"); });
    ranger(poses, (k, x) => {
      dessinerMarqueur(doc, k, x + 0.5, y, 5);
    });
  }
  return { octets: new Uint8Array(doc.output("arraybuffer")), places };
}
