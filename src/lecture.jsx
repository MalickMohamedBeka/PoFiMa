import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { COULEURS, FEUTRES, MARQUEURS, TEINTES_SECTION, encadre, teinte, trait } from "./marqueurs.js";
import { MARINE } from "./marque.js";
import Recherche from "./recherche.jsx";

/* ---------- Mémoire du PDF : sur l'appareil, jamais en ligne ---------- */
const base = () => new Promise((ok, non) => { const q = indexedDB.open("pofima", 2); q.onupgradeneeded = () => { for (const n of ["pdf", "lectures"]) if (!q.result.objectStoreNames.contains(n)) q.result.createObjectStore(n); }; q.onsuccess = () => { q.result.onversionchange = () => q.result.close(); ok(q.result); }; q.onerror = () => non(q.error); });
const magasin = async (mode, f, noms = ["pdf"]) => { const b = await base(); return new Promise((ok, non) => { const t = b.transaction(noms, mode), q = f(...noms.map((n) => t.objectStore(n))); t.oncomplete = () => { ok(q?.result); b.close(); }; t.onerror = t.onabort = () => { non(t.error); b.close(); }; }); };
export const garderPdf = (x) => magasin("readwrite", (s) => s.put(x, "courant"));
export const relirePdf = () => magasin("readonly", (s) => s.get("courant"));
export const oublierPdf = () => magasin("readwrite", (s) => s.delete("courant"));
export const garderSon = (x) => magasin("readwrite", (s) => (x ? s.put(x, "son") : s.delete("son")));
export const relireSon = () => magasin("readonly", (s) => s.get("son"));
// Mes lectures : les notes d'un côté, le PDF de l'autre, pour lister sans rien charger de lourd
export const lister = async () => ((await magasin("readonly", (s) => s.getAll(), ["lectures"])) || []).sort((a, b) => b.quand - a.quand);
export const jeter = (id) => magasin("readwrite", (l, p) => { l.delete(id); p.delete(`l:${id}`); }, ["lectures", "pdf"]);
const poserLecture = (x, pdf) => magasin("readwrite", (l, p) => { l.put(x, x.id); if (pdf) p.put(pdf, `l:${x.id}`); }, ["lectures", "pdf"]);
// Aucune lecture n'est effacée d'office. Si l'appareil est plein, les plus vieilles déjà téléchargées rendent leur PDF, jamais leurs notes
export const ranger = async (x, pdf) => {
  try { return await poserLecture(x, pdf); } catch (e) {
    const vieilles = (await lister()).filter((v) => v.pdf && v.id !== x.id && !v.aSauver?.fiche && !v.aSauver?.pdf && (v.marques.length || Object.values(v.fiche || {}).some((q) => typeof q === "string" && q.trim()))).slice(-10);
    if (!vieilles.length) throw e;
    for (const v of vieilles) await magasin("readwrite", (l, p) => { p.delete(`l:${v.id}`); l.put({ ...v, pdf: false }, v.id); }, ["lectures", "pdf"]);
    return poserLecture(x, pdf);
  }
};
export const sortirPdf = (id) => magasin("readonly", (s) => s.get(`l:${id}`));

let moteur;
export const chargerMoteur = () => moteur ||= new Promise((ok, non) => {
  const x = document.createElement("script"); x.src = navigator.serviceWorker?.controller ? "lecteur.js?v=VERSION_MOTEUR" : "lecteur.js"; // la version qui va avec cette page, même si le site a été mis à jour entre-temps
 
  x.onload = () => ok(window.PoFiMaLecteur); x.onerror = () => { moteur = null; x.remove(); non(new Error("moteur")); };
  document.head.append(x);
});

export const Marqueur = ({ cle, t = 22 }) => { const m = MARQUEURS[cle]; return (
  <svg className="marqueur" viewBox="0 0 24 24" width={t} height={t} aria-hidden="true" stroke={MARINE} strokeLinecap="round" strokeLinejoin="round">
    <path d={m.forme} fill={m.couleur} strokeWidth="1.5" />{m.trait && <path d={m.trait} fill="none" strokeWidth="2.2" />}{m.plein && <path d={m.plein} fill={MARINE} stroke="none" />}
  </svg>); };

const Trace = ({ d, t = 20 }) => <svg viewBox="0 0 24 24" width={t} height={t} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
export const T = { ecarter: "M4 4h16v5H4zM6 9v11h12V9M10 13h4", arreter: "M6 6h12v12H6z", chercher: "M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500L20 20", arret: "M12 3v8M6.500 6.500a8 8 0 1 0 11 0", ampoule: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.600 10.800c.6.500.9 1.200.9 2v.2h5.400v-.2c0-.8.3-1.500.9-2A6 6 0 0 0 12 3z", telecharger: "M12 4v11M7 10.500l5 5 5-5M5 20h14", fait: "M5 12.500l5 5L20 7", ambiance: "M3 19l6-9 4 6 3-4 5 7zM16.500 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4z", moins: "M5 12h14", plus: "M5 12h14M12 5v14", zone: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 12h8", annuler: "M4 9h10a6 6 0 0 1 0 12h-3M4 9l5-5M4 9l5 5", note: "M4 20l1-5L16 4l4 4L9 19zM14 6l4 4", panneau: "M3 5h18v14H3zM15 5v14", jouer: "M7 4l13 8-13 8z", pause: "M8 5v14M16 5v14", passer: "M5 5l9 7-9 7zM19 5v14", grand: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z", livre: "M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14", poubelle: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13", copier: "M9 9h11v11H9zM5 15H4V4h11v1" };

// Un marqueur occupe un carré de 17 points, dans le repère du PDF. Il se loge dans la marge, à gauche de la première ligne
// telle qu'on la voit : la page peut être tournée ou rognée.
const TAILLE = 17, ouvertes = { vues: {} };
const DROIT = { 90: "rotate(90deg) translateY(-100%)", 180: "rotate(180deg) translate(-100%,-100%)", 270: "rotate(270deg) translateX(-100%)" };
const enEcran = (v, r) => { const [a, b] = v.convertToViewportPoint(r[0], r[1]), [c, d] = v.convertToViewportPoint(r[2], r[3]); return { left: Math.min(a, c), top: Math.min(b, d), width: Math.abs(a - c), height: Math.abs(b - d) }; };
const dedans = (x, max) => Math.max(0, Math.min(x, max));
// Coin du marqueur sur la page vue à l'écran, sans jamais en sortir ; puis l'inverse, vers le repère du PDF
const auBord = (v, p) => { const q = enEcran(v, [p[0], p[1], p[0] + TAILLE, p[1] + TAILLE]); return { ...q, left: dedans(q.left, v.width - q.width), top: dedans(q.top, v.height - q.height) }; };
const versPoint = (v, x, y) => {
  const { width: t } = auBord(v, [0, 0]), g = dedans(x, v.width - t), h = dedans(y, v.height - t), [a, b] = v.convertToPdfPoint(g, h), [c, d] = v.convertToPdfPoint(g + t, h + t);
  return [+Math.min(a, c).toFixed(2), +Math.min(b, d).toFixed(2)];
};
// Où poser l'icône d'un passage : devant la colonne, sinon juste après la ligne, sinon dans la marge de la page.
// On prend la première place qui ne couvre ni un mot, ni une autre icône.
const enMarge = (rects, marques = [], moi) => {
  const r = rects[0], v = ouvertes.vues[r[0]]; if (!v) return [Math.max(2, r[1] - 21), r[4] - 15];
  const q = enEcran(v, r.slice(1)), t = auBord(v, [0, 0]).width, page = document.querySelector(`.page[data-page="${r[0]}"]`), b = page?.getBoundingClientRect(), e = b ? b.width / v.width : 1;
  const mots = b ? [...page.querySelectorAll(".textLayer span")].filter((x) => x.firstChild?.nodeType === 3 && x.textContent.trim()).map((x) => { const z = x.getBoundingClientRect(); return { l: (z.left - b.left) / e, r: (z.right - b.left) / e, t: (z.top - b.top) / e, b: (z.bottom - b.top) / e }; }).filter((z) => z.r > z.l) : [];
  const poses = marques.filter((m) => m.marque && m.id !== moi && m.page === r[0] && m.point).map((m) => { const z = auBord(v, m.point); return { l: z.left, r: z.left + t, t: z.top, b: z.top + t }; });
  // Bords de la colonne : on suit la ligne de proche en proche
  let g = q.left, d = q.left + q.width; const debout = q.height > q.width * 1.5; // texte couché sur le côté ou figure haute : on reste contre le passage
  const ligne = debout ? [] : mots.filter((z) => Math.min(z.b, q.top + q.height) - Math.max(z.t, q.top) > q.height * 0.4);
  for (let k = 0; k < 60; k++) { const g0 = g, d0 = d; for (const z of ligne) { if (z.l < g && z.r > g - q.height * 0.9) g = z.l; if (z.r > d && z.l < d + q.height * 0.9) d = z.r; } if (g === g0 && d === d0) break; }
  const dansColonne = rects.filter((x) => x[0] === r[0]).map((x) => enEcran(v, x.slice(1)).left).filter((x) => x > q.left - v.width * 0.45); g = Math.min(g, ...dansColonne);
  const bout = mots.length ? [Math.min(...mots.map((z) => z.l)), Math.max(...mots.map((z) => z.r))] : [g, d], y = debout || q.height > t * 2 ? q.top : q.top + q.height / 2 - t / 2, milieu = (g + d) / 2 > v.width / 2;
  const touche = (x, h, l, jeu) => l.some((z) => z.l < x + t - jeu && z.r > x + jeu && z.t < h + t - jeu && z.b > h + jeu);
  const X = [g - t - 3, d + 3, ...(milieu ? [bout[1] + 3, bout[0] - t - 3] : [bout[0] - t - 3, bout[1] + 3])].filter((x) => x >= 0 && x <= v.width - t);
  for (const x of X) for (let k = 0; k < 4; k++) { const h = y + k * (t + 1); if (h <= v.height - t && !touche(x, h, mots, 2) && !touche(x, h, poses, 1)) return versPoint(v, x, h); }
  return versPoint(v, Math.max(2, g - t - 3), y);
};
// Surlignage libre : aplat. Passage envoyé dans une section : fond pâle et souligné
export const habit = (m) => encadre(m) ? { background: "none", border: `3px solid ${teinte(m)}` } : ({ background: teinte(m), ...(trait(m) ? { boxShadow: `inset 0 -2px 0 ${trait(m)}` } : {}) });

/* ---------- Une page : dessin, texte sélectionnable, marques ---------- */
const Page = React.memo(function Page({ doc, n, echelle, taille, marques, choisie, moteurPdf, noterTaille, racine, saisir, trouves }) {
  const boite = useRef(null), toile = useRef(null), texte = useRef(null), pagePdf = useRef(null);
  // Pendant un zoom, la page s'étire tout de suite ; le dessin net suit dès que le geste s'arrête
  const [nette, setNette] = useState(echelle);
  useEffect(() => { if (nette === echelle) return; const t = setTimeout(() => setNette(echelle), 160); return () => clearTimeout(t); }, [echelle, nette]);
  const [base, setVue] = useState(null), vue = useMemo(() => base?.clone({ scale: echelle }), [base, echelle]), [visible, setVisible] = useState(false), [prete, setPrete] = useState(false);
  useEffect(() => { const o = new IntersectionObserver(([x]) => setVisible(x.isIntersecting), { root: racine.current, rootMargin: "900px 0px" }); o.observe(boite.current); return () => o.disconnect(); }, []);
  useEffect(() => {
    if (!visible) { setPrete(false); return; }
    let mort = false, rendu, couche;
    (async () => {
      const page = await doc.getPage(n); if (mort) return; pagePdf.current = page;
      const un = page.getViewport({ scale: 1 }); noterTaille(n, un);
      const v = page.getViewport({ scale: nette }), d = Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(16e6 / (v.width * v.height))), c = document.createElement("canvas");
      c.width = Math.floor(v.width * d); c.height = Math.floor(v.height * d); setVue(v);
      rendu = page.render({ canvas: c, viewport: v, transform: d === 1 ? null : [d, 0, 0, d, 0, 0] });
      await rendu.promise; if (mort) return;
      toile.current.replaceChildren(c);
      const dest = texte.current; dest.replaceChildren(); dest.style.transform = DROIT[v.rotation] || ""; dest.style.setProperty("--scale-round-x", "1px"); dest.style.setProperty("--scale-round-y", "1px"); // sans ces pas, pdf.js ne peut pas fixer la taille de la couche
      couche = new moteurPdf.TextLayer({ textContentSource: page.streamTextContent({ includeMarkedContent: true, disableNormalization: true }), container: dest, viewport: v });
      await couche.render(); if (mort) return;
      const fin = document.createElement("div"); fin.className = "fin-texte"; dest.append(fin); setPrete(true);
    })().catch((x) => { if (!/cancel/i.test(x?.name + x?.message)) console.warn(x); });
    return () => { mort = true; rendu?.cancel(); couche?.cancel(); texte.current?.replaceChildren(); };
  }, [visible, nette, doc]);
  // Page quittée : on rend la mémoire. Pendant un zoom, l'ancien dessin reste jusqu'au nouveau
  useEffect(() => { if (!visible) return; const t = toile.current; return () => { t.querySelectorAll("canvas").forEach((c) => { c.width = c.height = 0; }); t.replaceChildren(); pagePdf.current?.cleanup(); }; }, [visible, doc]);
  return (
    <div className="page" ref={boite} data-page={n} data-prete={prete || undefined} style={{ width: taille[0] * echelle, height: taille[1] * echelle, "--total-scale-factor": echelle }}>
      <div className="toile" ref={toile} />
      {vue && visible && <div className="marques-page">{marques.map((m) => m.rects.filter((r) => r[0] === n).map((r, i) => <i key={m.id + i} className={m.id === choisie ? "choisie" : ""} style={{ ...enEcran(vue, r.slice(1)), ...habit(m) }} />))}</div>}
      {vue && visible && trouves && <div className="trouves">{trouves.map((t) => t.rects.map((r, i) => <i key={t.k + "-" + i} className={t.ici ? "ici" : ""} style={enEcran(vue, r)} />))}</div>}
      {vue && visible && trouves?.some((t) => t.ici) && <div className="trouves tour">{trouves.filter((t) => t.ici).map((t) => t.rects.map((r, i) => <i key={i} style={enEcran(vue, r)} />))}</div>}
      <div className="textLayer" ref={texte} />
      {vue && visible && <div className="epingles">{marques.filter((m) => m.page === n).map((m) => {
        if (!m.marque && !m.note) return null;
        const q = m.marque ? auBord(vue, m.point) : enEcran(vue, m.rects[0].slice(1));
        return m.marque ? <span key={m.id} data-marque={m.id} className={m.id === choisie ? "choisie" : ""} style={{ left: q.left, top: q.top }} role="button" tabIndex="0" aria-label={`${MARQUEURS[m.marque].nom}, page ${n}. Flèches pour le déplacer`} title="Glissez pour déplacer" onPointerDown={saisir} onKeyDown={saisir} onKeyUp={saisir} onBlur={saisir}><Marqueur cle={m.marque} t={q.width} /></span> : <b key={m.id} style={{ left: q.left + q.width, top: q.top }} />;
      })}</div>}
      <span className="numero">{n}</span>
    </div>
  );
});

/* ---------- Le lecteur ---------- */
// Rectangles d'une sélection : un par ligne, en coordonnées du PDF
function rectangles(plage, racine, tailles, echelle, convertir) {
  const sortie = [];
  for (const p of racine.querySelectorAll(".page")) {
    if (!plage.intersectsNode(p)) continue;
    const b = p.getBoundingClientRect(), L = [];
    for (const q of plage.getClientRects()) {
      const cx = q.left + q.width / 2, cy = q.top + q.height / 2;
      if (q.width < 1.5 || q.height < 3 || cx < b.left || cx > b.right || cy < b.top || cy > b.bottom || q.height > b.height * 0.2) continue;
      const l = L.find((k) => Math.min(k.b, q.bottom) - Math.max(k.t, q.top) > Math.min(k.b - k.t, q.height) * 0.6 && q.left < k.r + q.height * 1.4 && q.right > k.l - q.height * 1.4);
      if (l) { l.l = Math.min(l.l, q.left); l.r = Math.max(l.r, q.right); l.t = Math.min(l.t, q.top); l.b = Math.max(l.b, q.bottom); }
      else L.push({ l: q.left, t: q.top, r: q.right, b: q.bottom });
    }
    const n = +p.dataset.page;
    for (const k of L) sortie.push([n, ...convertir(n, k.l - b.left, k.t - b.top, k.r - b.left, k.b - b.top)]);
  }
  return sortie;
}

// Ordre de lecture : page, colonne de gauche puis de droite, de haut en bas
export function ordonner(marques) {
  const cle = (m) => {
    const v = ouvertes.vues[m.page], R = m.rects.filter((r) => r[0] === m.page).map((r) => r.slice(1)), q = (R.length ? R : [[m.point[0], m.point[1], m.point[0] + TAILLE, m.point[1] + TAILLE]]).map((r) => (v ? enEcran(v, r) : { left: r[0], top: 842 - r[3], width: r[2] - r[0] }));
    const bord = R.length ? Math.min(...q.map((z) => z.left)) : q[0].left + q[0].width;
    return [m.page, bord > (v?.width || 595) / 2 - 6 ? 1 : 0, Math.min(...q.map((z) => z.top))];
  };
  return marques.map((m) => [cle(m), m]).sort(([a], [b]) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).map(([, m]) => m);
}

export default function Lecture({ doc, moteurPdf, marques, setMarques, phase, sections, choisie, choisir, cible, positionInitiale, surPosition, dire, annuler, refaire, peutAnnuler, panneau }) {
  const zone = useRef(null), vues = useRef({});
  const [large, setLarge] = useState(0), [zoom, setZoom] = useState(1), [tailles, setTailles] = useState({});
  const [page, setPage] = useState(positionInitiale?.[0] || 1), [menu, setMenu] = useState(null), [outil, setOutil] = useState(null), [cadre, setCadre] = useState(null);
  const ancre = useRef(positionInitiale || [1, 0]), voyage = useRef(false);
  const defaut = tailles[1] || [595, 842]; ouvertes.vues = vues.current;

  useEffect(() => { let mort = false; (async () => {
    const t = {}; for (let n = 1; n <= doc.numPages; n++) { const p = await doc.getPage(n); if (mort) return; vues.current[n] = p.getViewport({ scale: 1 }); t[n] = [vues.current[n].width, vues.current[n].height]; if (n === 1 || n % 25 === 0 || n === doc.numPages) setTailles({ ...t }); }
  })().catch(() => {}); return () => { mort = true; }; }, [doc]);
  useLayoutEffect(() => { const o = new ResizeObserver(([x]) => setLarge(x.contentRect.width)); o.observe(zone.current); return () => o.disconnect(); }, []);
  const ajuste = large ? Math.min(1.75, (large - (large < 600 ? 16 : 56)) / defaut[0]) : 1;
  const echelle = Math.max(0.3, Math.min(5, ajuste * zoom));
  const noterTaille = useCallback((n, v) => { vues.current[n] = v; setTailles((t) => (t[n]?.[0] === v.width && t[n]?.[1] === v.height ? t : { ...t, [n]: [v.width, v.height] })); }, []);

  const aller = useCallback((n, part = 0, doux) => {
    const z = zone.current, p = z?.querySelector(`[data-page="${n}"]`); if (!p) return;
    z.scrollTo({ top: p.offsetTop + p.offsetHeight * part - 14, behavior: doux ? "smooth" : "auto" });
  }, []);
  // Un changement de taille garde la ligne lue sous les yeux
  useLayoutEffect(() => { if (large && tailles[1]) { voyage.current = true; aller(...ancre.current); { const w = zone.current; w.scrollLeft = cote.current * w.scrollWidth - w.clientWidth / 2; } requestAnimationFrame(() => { voyage.current = false; }); } }, [echelle, large, Object.keys(tailles).length]);
  const garde = useRef(0), cote = useRef(0.5);
  // Deux doigts : zoom de l'article seul, la barre d'outils ne bouge pas
  const echelleRef = useRef(1); echelleRef.current = zoom;
  useEffect(() => {
    const z = zone.current; let d0 = 0, z0 = 1, image = 0;
    const ecart = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const debut = (e) => { if (e.touches.length === 2) { d0 = ecart(e); z0 = echelleRef.current; } };
    const bouge = (e) => { if (e.touches.length !== 2 || !d0) return; e.preventDefault(); const k = Math.max(1, Math.min(4, z0 * ecart(e) / d0)); cancelAnimationFrame(image); image = requestAnimationFrame(() => setZoom(k)); };
    const fin = (e) => { if (e.touches.length < 2) d0 = 0; };
    z.addEventListener("touchstart", debut, { passive: true }); z.addEventListener("touchmove", bouge, { passive: false }); z.addEventListener("touchend", fin); z.addEventListener("touchcancel", fin);
    return () => { cancelAnimationFrame(image); z.removeEventListener("touchstart", debut); z.removeEventListener("touchmove", bouge); z.removeEventListener("touchend", fin); z.removeEventListener("touchcancel", fin); };
  }, []);
  const surDefilement = () => {
    const w = zone.current; if (!voyage.current && w.scrollWidth > w.clientWidth + 2) cote.current = (w.scrollLeft + w.clientWidth / 2) / w.scrollWidth;
    const z = zone.current; let trouve;
    for (const p of z.querySelectorAll(".page")) if (p.offsetTop + p.offsetHeight > z.scrollTop + 20) { trouve = p; break; }
    if (!trouve) return;
    const n = +trouve.dataset.page;
    if (!voyage.current) { ancre.current = [n, Math.max(0, (z.scrollTop + 14 - trouve.offsetTop) / trouve.offsetHeight)]; surPosition(ancre.current); }
    const milieu = [...z.querySelectorAll(".page")].find((p) => p.offsetTop + p.offsetHeight > z.scrollTop + z.clientHeight / 2); setPage(milieu ? +milieu.dataset.page : n);
    if (performance.now() > garde.current) setMenu(null);
  };
  useEffect(() => { if (!cible) return; const v = vues.current[cible.page], m = marques.find((x) => x.id === choisie), q = m?.rects[0]; aller(cible.page, v ? Math.max(0, Math.min(v.convertToViewportPoint(q ? q[1] : m?.point[0] || 0, cible.y)[1], v.convertToViewportPoint(q ? q[3] : m?.point[0] || 0, cible.y)[1]) / v.height - 0.16) : 0, true); }, [cible]);
  useEffect(() => { const z = zone.current, f = (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); setZoom((x) => Math.max(0.4, Math.min(4, x * Math.exp(-e.deltaY / 300)))); }; z.addEventListener("wheel", f, { passive: false }); return () => z.removeEventListener("wheel", f); }, []);

  const convertir = (n, a, b, c, d) => { const v = vues.current[n].clone({ scale: echelle }), [x1, y1] = v.convertToPdfPoint(a, b), [x2, y2] = v.convertToPdfPoint(c, d); return [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)].map((k) => +k.toFixed(2)); };

  // Sélection de texte : le menu paraît dès qu'on relâche
  const presse = useRef(false); // hors de l'effet : il survit à un changement de page pendant le geste
  useEffect(() => {
    let t;
    const lire = () => {
      const s = getSelection(), z = zone.current;
      if (!s.rangeCount || s.isCollapsed || !z?.contains(s.anchorNode) || outil) return setMenu((m) => (m?.zone ? m : null));
      const plage = s.getRangeAt(0), texte = moteurPdf.nettoyer(s.toString()); if (!texte) return setMenu(null);
      const rects = rectangles(plage, z, tailles, echelle, convertir); if (!rects.length) return setMenu(null);
      const q = [...plage.getClientRects()].filter((x) => x.width > 1.5), h = z.parentElement.getBoundingClientRect(), der = q[q.length - 1] || plage.getBoundingClientRect(), haut = q[0] || der;
      if (h.width <= 640 || h.height < 330) { // téléphone : menu posé en bas, l'article remonte s'il le faut
        const trop = der.bottom - (h.bottom - (h.height < 330 ? 178 : 214)); if (trop > 0) { garde.current = performance.now() + 500; z.scrollTop += Math.min(trop, Math.max(0, haut.top - h.top - z.offsetTop - 6)); }
        return setMenu({ texte, rects, bas: true });
      }
      setMenu({ texte, rects, x: Math.max(8, Math.min(h.width - 372, der.right - h.left - 170)), y: der.bottom - h.top + 10, haut: haut.top - h.top, l: Math.min(...q.map((k) => k.left)) - h.left, r: Math.max(...q.map((k) => k.right)) - h.left });
    };
    const change = () => {
      // Empêche la sélection de sauter jusqu'en bas de page entre deux lignes
      const s = getSelection();
      if (s.rangeCount && presse.current) { const r = s.getRangeAt(0), debut = s.anchorNode === r.endContainer && s.anchorOffset === r.endOffset; let a = debut ? r.startContainer : r.endContainer; if (a.nodeType === 3) a = a.parentNode;
        const c = a.closest?.(".textLayer"), f = c?.querySelector(".fin-texte"); if (f && a !== c && a !== f && a.parentElement) { f.style.width = c.style.width; f.style.height = c.style.height; a.parentElement.insertBefore(f, debut ? a : a.nextSibling); } }
      clearTimeout(t); if (!presse.current) t = setTimeout(lire, 260);
    };
    const bas = (e) => { presse.current = !!e.target.closest?.(".textLayer"); if (presse.current) zone.current?.classList.add("tire"); };
    const haut = () => { if (!presse.current) return; presse.current = false; zone.current?.classList.remove("tire"); zone.current?.querySelectorAll(".fin-texte").forEach((f) => { f.style.width = f.style.height = ""; f.parentElement.closest(".textLayer")?.append(f); }); clearTimeout(t); t = setTimeout(lire, 20); };
    document.addEventListener("selectionchange", change); addEventListener("pointerdown", bas, true); addEventListener("pointerup", haut, true); addEventListener("pointercancel", haut, true);
    return () => { clearTimeout(t); document.removeEventListener("selectionchange", change); removeEventListener("pointerdown", bas, true); removeEventListener("pointerup", haut, true); removeEventListener("pointercancel", haut, true); };
  });

  const id = () => Math.random().toString(36).slice(2, 10);
  // Le menu reste entier à l'écran : sous la sélection s'il y a la place, sinon au-dessus
  const placer = useCallback((el) => {
    if (!el || el.classList.contains("en-bas")) return; const H = el.offsetHeight, max = el.parentElement.clientHeight - H - 8, y = el.offsetTop, haut = +el.dataset.haut; if (y <= max) return;
    if (haut - H - 10 >= 8) { el.style.top = `${haut - H - 10}px`; return; }
    // Ni dessous ni dessus : à côté, pour que la phrase reste visible
    const L = el.offsetWidth, W = el.parentElement.clientWidth, g = +el.dataset.l, d = +el.dataset.r; el.style.top = `${Math.max(8, Math.min(max, haut))}px`;
    if (d + 10 + L <= W - 8) el.style.left = `${d + 10}px`; else if (g - 10 - L >= 8) el.style.left = `${g - 10 - L}px`;
  }, [menu]);
  const creer = (plus, ouvrir) => {
    const r = menu.rects[0], marque = plus.marque, m = { id: id(), page: r[0], rects: menu.rects, texte: menu.texte || "", phase, section: "", marque: "", note: "", quand: Date.now(), ...(plus.section || marque ? {} : { couleur: FEUTRES[phase] }), ...plus };
    if (marque) m.point = enMarge(m.rects, marques);
    setMarques((l) => [...l, m]); getSelection().removeAllRanges(); setMenu(null); choisir(ouvrir ? m.id : null, ouvrir);
    if (plus.section) dire(`Ajouté à la fiche : ${sections.find((x) => x.cle === plus.section).nom}.`);
  };
  // Un marqueur posé se déplace : à la souris, au doigt, au stylet ou aux flèches. Enregistré une seule fois, à la fin
  const glisse = useRef(0), pousse = useRef(null), prise = useRef(null), saisir = useCallback((e) => prise.current(e), []);
  const deposer = (el) => {
    const n = +el.closest(".page").dataset.page, point = versPoint(vues.current[n].clone({ scale: echelle }), parseFloat(el.style.left), parseFloat(el.style.top));
    setMarques((l) => l.map((m) => (m.id === el.dataset.marque ? { ...m, point } : m)));
  };
  prise.current = (e) => {
    const el = e.currentTarget, page = el.closest(".page"), mettre = (x, y) => { el.style.left = `${dedans(x, page.clientWidth - el.offsetWidth)}px`; el.style.top = `${dedans(y, page.clientHeight - el.offsetHeight)}px`; }, x0 = parseFloat(el.style.left), y0 = parseFloat(el.style.top);
    if (e.type === "keydown") {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); return choisir(el.dataset.marque, true); }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return;
      e.preventDefault(); e.stopPropagation(); const k = (e.shiftKey ? 10 : 2) * echelle; mettre(x0 + d[0] * k, y0 + d[1] * k); pousse.current = el; return;
    }
    if (e.type === "keyup" || e.type === "blur") { if (pousse.current === el) { pousse.current = null; deposer(el); } return; }
    if (outil || e.button || !e.isPrimary) return;
    e.preventDefault(); el.focus({ preventScroll: true }); el.setPointerCapture(e.pointerId);
    const cx = e.clientX, cy = e.clientY, b0 = page.getBoundingClientRect(); let etat = "clic", der = null;
    const bouger = (v) => { if (etat === "annule" || (etat === "clic" && Math.hypot(v.clientX - cx, v.clientY - cy) < 3)) return; etat = "tire"; der = v; el.classList.add("saisie"); suivre(); };
    const suivre = () => { if (etat !== "tire" || !der) return; const b = page.getBoundingClientRect(); mettre(x0 + der.clientX - cx + b0.left - b.left, y0 + der.clientY - cy + b0.top - b.top); }; // l'article peut défiler pendant le geste
    const laisser = () => { el.classList.remove("saisie"); el.style.left = `${x0}px`; el.style.top = `${y0}px`; };
    const echap = (v) => { if (v.key !== "Escape" || etat !== "tire") return; v.preventDefault(); v.stopImmediatePropagation(); etat = "annule"; laisser(); };
    const fin = (v) => {
      zone.current?.removeEventListener("scroll", suivre); el.removeEventListener("pointermove", bouger); el.removeEventListener("pointerup", fin); el.removeEventListener("pointercancel", fin); removeEventListener("keydown", echap, true);
      if (etat === "clic") return; glisse.current = performance.now();
      if (etat === "tire") { if (v.type === "pointerup") { el.classList.remove("saisie"); deposer(el); } else laisser(); }
    };
    zone.current?.addEventListener("scroll", suivre); el.addEventListener("pointermove", bouger); el.addEventListener("pointerup", fin); el.addEventListener("pointercancel", fin); addEventListener("keydown", echap, true);
  };
  const touche = useRef(null); touche.current = (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "f" && !document.querySelector("dialog[open], .guide")) { e.preventDefault(); return document.getElementById("recherche-article")?.select(); }
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector("dialog[open], .guide")) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); return e.shiftKey ? refaire() : annuler(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); return refaire(); }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape") { setOutil(null); setMenu(null); setCadre(null); getSelection().removeAllRanges(); }
    if (e.key === "ArrowRight" && page < doc.numPages) aller(page + 1, 0, true);
    if (e.key === "ArrowLeft" && page > 1) aller(page - 1, 0, true);
    if (menu) { const k = e.key.toLowerCase(); if (k === "h") creer({}); if (k === "e") creer({ marque: "etoile" }); if (k === "g") creer({ marque: "garde" }); }
  };
  useEffect(() => { const f = (e) => touche.current(e); addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);

  // Au clavier, le marqueur se pose au milieu de ce qu'on voit, puis se déplace aux flèches
  const poserAuMilieu = (k) => {
    const z = zone.current, h = z.scrollTop + z.clientHeight / 2, p = [...z.querySelectorAll(".page")].find((x) => x.offsetTop + x.offsetHeight > h), n = +p?.dataset.page; if (!vues.current[n]) return;
    const v = vues.current[n].clone({ scale: echelle }), m = { id: id(), page: n, rects: [], texte: "", phase, section: "", marque: k, note: "", quand: Date.now(), point: versPoint(v, p.offsetWidth / 2, Math.max(0, h - p.offsetTop)) };
    setMarques((l) => [...l, m]); setOutil(null); dire(`${MARQUEURS[k].nom} posé. Flèches pour le déplacer, Entrée pour l'ouvrir.`);
    setTimeout(() => z.querySelector(`[data-marque="${m.id}"]`)?.focus({ preventScroll: true }), 80);
  };
  const reperer = (e) => { const p = e.target.closest(".page"); if (!p) return null; const b = p.getBoundingClientRect(); return { n: +p.dataset.page, x: e.clientX - b.left, y: e.clientY - b.top, b }; };
  const clic = (e) => {
    const q = reperer(e); if (!q || !vues.current[q.n]) return;
    const v = vues.current[q.n].clone({ scale: echelle }), [x, y] = v.convertToPdfPoint(q.x, q.y);
    if (outil && outil !== "zone") {
      const m = { id: id(), page: q.n, rects: [], texte: "", phase, section: "", marque: outil, note: "", quand: Date.now(), point: versPoint(v, q.x - (TAILLE * echelle) / 2, q.y - (TAILLE * echelle) / 2) };
      setMarques((l) => [...l, m]); setOutil(null); return choisir(m.id, true);
    }
    const pose = !outil && e.target.closest("[data-marque]");
    if (pose) { const suite = performance.now() - glisse.current < 300; glisse.current = 0; return suite ? undefined : choisir(pose.dataset.marque, true); } // le clic qui termine un déplacement ne compte pas
    if (outil || !getSelection().isCollapsed) return;
    const m = [...marques].reverse().find((m) => (m.page === q.n && m.marque && x >= m.point[0] - 2 && x <= m.point[0] + 19 && y >= m.point[1] - 2 && y <= m.point[1] + 19) || m.rects.some((r) => r[0] === q.n && x >= r[1] && x <= r[3] && y >= r[2] && y <= r[4]));
    choisir(m?.id || null, !!m);
  };
  const tirer = {
    onPointerDown: (e) => { if (outil !== "zone") return; const q = reperer(e); if (!q) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setCadre({ ...q, x2: q.x, y2: q.y }); },
    onPointerMove: (e) => { if (cadre) setCadre({ ...cadre, x2: Math.max(0, Math.min(cadre.b.width, e.clientX - cadre.b.left)), y2: Math.max(0, Math.min(cadre.b.height, e.clientY - cadre.b.top)) }); },
    onPointerCancel: () => setCadre(null),
    onPointerUp: () => {
      if (!cadre) return; const c = cadre; setCadre(null); setOutil(null);
      if (Math.abs(c.x2 - c.x) < 8 || Math.abs(c.y2 - c.y) < 8) return;
      const h = zone.current.parentElement.getBoundingClientRect(), bas = Math.max(c.y, c.y2) + c.b.top - h.top;
      setMenu({ zone: true, texte: "", rects: [[c.n, ...convertir(c.n, c.x, c.y, c.x2, c.y2)]], x: Math.max(8, Math.min(h.width - 372, Math.min(c.x, c.x2) + c.b.left - h.left)), y: bas + 10, haut: Math.min(c.y, c.y2) + c.b.top - h.top, l: Math.min(c.x, c.x2) + c.b.left - h.left, r: Math.max(c.x, c.x2) + c.b.left - h.left, bas: h.width <= 640 || h.height < 330 });
    },
  };
  /* Recherche */
  const [vus, setVus] = useState({ liste: [], i: 0 }), vise = useRef(null);
  const montrer = useCallback((liste, i) => {
    setVus({ liste, i }); const t = liste[i]; vise.current = t; if (!t) return;
    // Page pas encore connue : on la mesure, puis on va jusqu'au mot et pas seulement en haut de la page
    if (!vues.current[t.page]) { aller(t.page); doc.getPage(t.page).then((p) => { if (vise.current !== t) return; noterTaille(t.page, p.getViewport({ scale: 1 })); requestAnimationFrame(() => vise.current === t && montrer(liste, i)); }).catch(() => {}); return; }
    const v = vues.current[t.page];
    const q = enEcran(v, t.rects[0]), z = zone.current; aller(t.page, Math.max(0, q.top / v.height - 0.16));
    const e = echelleVue.current, x = q.left * e; if (z.scrollWidth > z.clientWidth + 2 && (x < z.scrollLeft + 20 || x + q.width * e > z.scrollLeft + z.clientWidth - 20)) z.scrollLeft = x - z.clientWidth / 3;
  }, [doc]);
  const echelleVue = useRef(1); echelleVue.current = echelle;
  const trouves = useMemo(() => { const o = {}; vus.liste.forEach((t, k) => (o[t.page] ||= []).push({ ...t, k, ici: k === vus.i })); return o; }, [vus]);
  const parPage = useMemo(() => { const o = {}; for (const m of marques) for (const n of new Set([m.page, ...m.rects.map((r) => r[0])])) (o[n] ||= []).push(m); return o; }, [marques]);
  const VIDE = useRef([]).current, proches = [...sections].sort((a, b) => (b.phase === phase) - (a.phase === phase));

  return (
    <div className={`lecteur ${outil ? "pose" : ""}`}>
      <div className="defile" ref={zone} onScroll={surDefilement} onClick={clic} {...tirer} tabIndex="0" aria-label="Article">
        {Array.from({ length: doc.numPages }, (_, i) => <Page key={i} racine={zone} doc={doc} n={i + 1} echelle={echelle} taille={tailles[i + 1] || defaut} marques={parPage[i + 1] || VIDE} choisie={choisie} moteurPdf={moteurPdf} noterTaille={noterTaille} saisir={saisir} trouves={trouves[i + 1]} />)}
      </div>
      <Recherche {...{ doc, moteurPdf, page, montrer, dire }} fermer={() => zone.current?.focus({ preventScroll: true })} />
      {cadre && (() => { const h = zone.current.parentElement.getBoundingClientRect(); return <div className="cadre" style={{ left: Math.min(cadre.x, cadre.x2) + cadre.b.left - h.left, top: Math.min(cadre.y, cadre.y2) + cadre.b.top - h.top, width: Math.abs(cadre.x2 - cadre.x), height: Math.abs(cadre.y2 - cadre.y) }} />; })()}

      {menu && <div className={`menu ${menu.bas ? "en-bas" : ""}`} data-haut={menu.haut ?? 0} data-l={menu.l ?? 0} data-r={menu.r ?? 9999} style={menu.bas ? undefined : { left: menu.x, top: menu.y }} role="toolbar" aria-label="Marquer ce passage" ref={placer} onPointerDown={(e) => e.preventDefault()}>
        <div className="vers"><span>Vers la fiche</span>{proches.map((x) => <button key={x.cle} style={{ background: TEINTES_SECTION[x.cle].fond }} onClick={() => creer({ section: x.cle, phase: x.phase })}>{x.court}</button>)}</div>
        <div className="palette"><span>Surligner</span>{Object.entries(COULEURS).map(([c, n]) => <button key={c} aria-label={`Surligner en ${n.toLowerCase()}`} title={`${n}${c === FEUTRES[phase] ? " (H)" : ""}`} className={c === FEUTRES[phase] ? "defaut" : ""} onClick={() => creer({ couleur: c })}><i style={{ background: c }} /></button>)}</div>
        <div className="rangee">
          <span className="simple">Marquer</span>
          {Object.entries(MARQUEURS).map(([k, m]) => <button key={k} title={m.nom} aria-label={m.nom} onClick={() => creer({ marque: k })}><Marqueur cle={k} /></button>)}
          <button title="Surligner et écrire une note" aria-label="Surligner et écrire une note" onClick={() => creer({}, true)}><Trace d={T.note} /></button>
          {menu.texte && <button title="Copier" aria-label="Copier" onClick={() => { navigator.clipboard?.writeText(menu.texte).then(() => dire("Texte copié."), () => dire("Copie refusée par le navigateur.")); setMenu(null); }}><Trace d={T.copier} /></button>}
        </div>
      </div>}

      <div className="outils" role="toolbar" aria-label="Outils de lecture">
        <label className="folio"><input key={page} defaultValue={page} inputMode="numeric" aria-label="Page" onFocus={(e) => e.target.select()} onKeyDown={(e) => { if (e.key === "Enter") e.target.blur(); }} onBlur={(e) => { const n = parseInt(e.target.value, 10); if (n >= 1 && n <= doc.numPages && n !== page) aller(n); else e.target.value = page; }} /> / {doc.numPages}</label>
        <span className="loupe"><button aria-label="Réduire" title="Réduire" onClick={() => setZoom((x) => Math.max(0.4, x / 1.15))}><Trace d={T.moins} /></button>
          <button className="pourcent" title="Ajuster à la largeur" onClick={() => setZoom(1)}>{Math.round(echelle * 75)} %</button>
          <button aria-label="Agrandir" title="Agrandir" onClick={() => setZoom((x) => Math.min(4, x * 1.15))}><Trace d={T.plus} /></button></span>
        <span className="epingler">{Object.entries(MARQUEURS).map(([k, m]) => <button key={k} aria-pressed={outil === k} aria-label={`Poser : ${m.nom}`} title={`Poser : ${m.nom}`} onClick={(x) => { if (!x.detail) return poserAuMilieu(k); dire(""); setOutil(outil === k ? null : k); }}><Marqueur cle={k} /></button>)}</span>
        <button aria-pressed={outil === "zone"} aria-label="Marquer une zone" title="Marquer une zone (figure, page scannée)" onClick={() => { dire(""); setOutil(outil === "zone" ? null : "zone"); }}><Trace d={T.zone} /></button>
        <button disabled={!peutAnnuler} aria-label="Annuler" title="Annuler (Ctrl+Z)" onClick={annuler}><Trace d={T.annuler} /></button>
        {panneau}
      </div>
      {outil && <p className="aide-outil">{outil === "zone" ? "Tracez un rectangle sur la page." : `Cliquez sur la page pour poser « ${MARQUEURS[outil].nom} ».`} {matchMedia("(pointer:coarse)").matches ? "Retouchez l'icône pour annuler." : "Échap pour annuler."}</p>}
    </div>
  );
}

/* ---------- La liste des marques ---------- */
export function Marques({ marques, setMarques, choisie, choisir, voir, sections }) {
  const [filtre, setFiltre] = useState(""), liste = useRef(null);
  const tri = ordonner(marques);
  const vues = filtre ? tri.filter((m) => m.marque === filtre) : tri;
  const change = (id, x) => setMarques((l) => l.map((m) => (m.id === id ? { ...m, ...x } : m)));
  useEffect(() => { if (choisie) { setFiltre(""); setTimeout(() => liste.current?.querySelector(".ouverte")?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 30); } }, [choisie]);
  if (!marques.length) return <div className="vide"><p><b>Sélectionnez une phrase dans l'article.</b></p><p>Envoyez-la dans la fiche, surlignez-la ou posez un marqueur. Tout se retrouve ici, avec le numéro de page.</p>
    <ul>{Object.entries(MARQUEURS).map(([k, m]) => <li key={k}><Marqueur cle={k} />{m.nom}</li>)}</ul></div>;
  return <>
    <div className="filtres" role="toolbar" aria-label="Filtrer">{[["", "Tout"], ...Object.entries(MARQUEURS).filter(([k]) => marques.some((m) => m.marque === k))].map(([k, m]) => <button key={k} aria-pressed={filtre === k} aria-label={k ? m.nom : "Tout"} title={k ? m.nom : "Tout"} onClick={() => setFiltre(k)}>{k ? <Marqueur cle={k} t={20} /> : "Tout"}<em>{k ? marques.filter((x) => x.marque === k).length : marques.length}</em></button>)}</div>
    <ul className="liste" ref={liste}>{vues.map((m) => {
      const ouverte = m.id === choisie, section = sections.find((x) => x.cle === m.section);
      return <li key={m.id} className={ouverte ? "ouverte" : ""}>
        <button className="carte" aria-expanded={ouverte} onClick={() => { choisir(ouverte ? null : m.id, true); if (!ouverte) voir(m); }}>
          <span className="carte-tete">{m.marque && <Marqueur cle={m.marque} t={20} />}<b>{section?.nom || (m.marque ? MARQUEURS[m.marque].nom : m.texte ? "Surligné" : "Zone")}</b><span>p. {m.page}</span></span>
          {m.texte ? <span className="extrait"><mark style={habit(m)}>{m.texte}</mark></span> : m.rects.length ? <span className="extrait">Zone de la page {m.page}</span> : null}
          {m.note && !ouverte && <span className="note-courte">{m.note}</span>}
        </button>
        {ouverte && <div className="edition">
          <textarea id={`marque-${m.id}`} rows="2" autoFocus={!m.note && Date.now() - m.quand < 2000} value={m.note} placeholder="Votre note" aria-label="Votre note" onChange={(e) => change(m.id, { note: e.target.value })} />
          <select aria-label="Section de la fiche" value={m.section} onChange={(e) => { const x = sections.find((q) => q.cle === e.target.value); change(m.id, { section: e.target.value, ...(x ? { phase: x.phase } : {}) }); }}>
            <option value="">Pas dans une section</option>{sections.map((x) => <option key={x.cle} value={x.cle}>{x.nom}</option>)}</select>
          {m.rects.length > 0 && !m.section && <div className="palette">{Object.entries(COULEURS).map(([c, n]) => <button key={c} aria-label={n} title={n} aria-pressed={teinte(m) === c} onClick={() => change(m.id, { couleur: m.marque && m.couleur === c ? undefined : c })}><i style={{ background: c }} /></button>)}</div>}
          <div className="rangee">{Object.entries(MARQUEURS).map(([k, q]) => <button key={k} aria-pressed={m.marque === k} aria-label={q.nom} title={q.nom} onClick={() => {
            if (m.marque === k && !m.rects.length) return; change(m.id, m.marque === k ? { marque: "", couleur: m.couleur || FEUTRES[m.phase] } : { marque: k, point: m.point || enMarge(m.rects, marques, m.id), ...(m.marque || m.section ? {} : { couleur: teinte(m) }) }); }}><Marqueur cle={k} /></button>)}
            <button className="supprimer" aria-label="Supprimer" title="Supprimer" onClick={() => { setMarques((l) => l.filter((x) => x.id !== m.id)); choisir(null); }}><Trace d={T.poubelle} /></button></div>
        </div>}
      </li>; })}</ul>
  </>;
}
export { Trace };
