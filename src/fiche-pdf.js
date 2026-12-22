// Fiche de lecture en PDF (A4), fabriquée sur l'appareil, sans serveur
import { jsPDF } from "jspdf";
import { CERCLE, NOM, point } from "./marque.js";
import NORMAL from "./plex-400Regular.b64";
import GRAS from "./plex-700Bold.b64";

const MARINE = [30, 43, 61], CORAIL = [253, 80, 81], ENCRE = [22, 26, 40], GRIS = [92, 101, 117], BLEU = [27, 75, 143];
const FEUTRE = { p1: [255, 217, 59], p2: [140, 235, 192], p3: [255, 156, 192] };
const G = 20, L = 170, BAS = 277; // marge gauche, largeur utile, limite basse, en mm

// La police couvre le français, le grec et les signes mathématiques courants
const HORS = /[^\n\x20-\x7e\xa0-\u017f\u0218-\u021b\u0370-\u03ff\u2010-\u2027\u202f-\u203a\u2070-\u209c\u20ac\u2122\u2190-\u2193\u2202-\u222b\u2248\u2260-\u2265]/gu;
const net = (t) => String(t || "").normalize("NFC").replace(/\r/g, "").replace(/\t/g, " ").replace(/⁻/g, "-").replace(/[\u202f\u00a0]/g, " ").replace(HORS, "?").trim();
const enClair = (ms) => { const t = Math.round(ms / 1000), m = Math.floor(t / 60); return m ? `${m} min${t % 60 ? ` ${String(t % 60).padStart(2, "0")} s` : ""}` : `${t} s`; };

export function creerPdf({ titre, fiche, etat, temps, debut, lecteur, prevu, signature, phases, sections }) {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  for (const [nom, b, s] of [["n.ttf", NORMAL, "normal"], ["g.ttf", GRAS, "bold"]]) { doc.addFileToVFS(nom, b); doc.addFont(nom, "Plex", s); }
  const police = (taille, gras, c = ENCRE) => { doc.setFont("Plex", gras ? "bold" : "normal"); doc.setFontSize(taille); doc.setTextColor(...c); };
  const pas = (taille, inter = 1.4) => taille * 0.3528 * inter;
  const d = new Date(debut || Date.now()), nomTitre = net(titre) || "Sans titre";
  const date = d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  doc.setProperties({ title: `Fiche de lecture : ${nomTitre}`, author: net(lecteur), subject: "Fiche de lecture", creator: NOM });
  let y = 0;
  const place = (h) => { if (y + h > BAS) { doc.addPage(); y = 22; } };
  const bloc = (t, taille, gras, c, x = G, w = L, inter = 1.4) => {
    police(taille, gras, c);
    for (const l of doc.splitTextToSize(t, w)) { place(pas(taille, inter)); police(taille, gras, c); y += pas(taille, inter); doc.text(l, x, y - pas(taille, inter) * 0.28); }
  };

  // En-tête
  doc.setFillColor(...MARINE); doc.rect(0, 0, 210, 17, "F");
  // Logo : la page puis le cercle du minuteur
  const e = 0.0185, X = (v) => G + (v - 256) * e, Y = (v) => 3.4 + (v - 240) * e;
  doc.setLineCap("round"); doc.setLineJoin("round"); doc.setLineWidth(0.72); doc.setDrawColor(255, 255, 255);
  const v = (x, y) => [x * e, y * e];
  doc.lines([v(0, -90.3), [...v(-78.5, -53), ...v(-160.5, -88.4), ...v(-271, -88.4)], v(0, 328.6), [...v(105.6, 0), ...v(194.1, 34.1), ...v(271, 88.2)], v(0, -97.5)], X(544), Y(528.7));
  const pts = Array.from({ length: 73 }, (_, k) => point(CERCLE.de - ((CERCLE.de + 360 - CERCLE.a) * k) / 72));
  doc.setDrawColor(...CORAIL); doc.lines(pts.slice(1).map((q, k) => v(q[0] - pts[k][0], q[1] - pts[k][1])), X(pts[0][0]), Y(pts[0][1]));
  doc.setLineCap("butt");
  police(11, true, [255, 255, 255]); doc.text("Fiche de lecture", G + 13, 10.8);
  police(9.5, false, [255, 255, 255]); doc.text([net(lecteur), date].filter(Boolean).join("  |  "), G + L, 10.8, { align: "right" });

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

  // Synthèse
  for (const s of sections) {
    const t = net(fiche[s.cle]); if (!t) continue;
    y += 7; place(7 + pas(10.5, 1.5) * 2);
    police(12.5, true); doc.setFillColor(...FEUTRE[s.phase]);
    doc.rect(G, y + 2.6, doc.getTextWidth(s.nom) + 3, 3.2, "F"); doc.text(s.nom, G + 1.5, y + 5); y += 8;
    bloc(t, 10.5, false, ENCRE, G, L, 1.5);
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
  for (let i = 1; i <= n; i++) { doc.setPage(i); police(8.5, false, GRIS); doc.text(signature, G, 288); doc.text(`${i} / ${n}`, G + L, 288, { align: "right" }); }
  return new Uint8Array(doc.output("arraybuffer"));
}
