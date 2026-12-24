import React, { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { createPortal } from "react-dom";
import TICS from "./tics.b64";
import { creerNotes, creerPdf } from "./fiche-pdf.js";
import { MARINE, NOM, SIGNATURE } from "./marque.js";
import Accueil, { Logo } from "./accueil.jsx";
import Lecture, { habit, Marques, Marqueur, Trace, T, chargerMoteur, garderPdf, oublierPdf, relirePdf, garderSon, ordonner, jeter, lister, ranger, relireSon, sortirPdf } from "./lecture.jsx";
import { MARQUEURS, TEINTES_SECTION } from "./marqueurs.js";
import Avis from "./avis.jsx";
import Guide from "./guide.jsx";
import Conseils from "./conseils.jsx";
import Decor, { DECORS } from "./pauses.jsx";
import { CREDITS, SONS, jouerSons, ticSons } from "./ambiances.js";
import { RECITATEURS, SOURATES, SOUVENT, jouerFlux, recitation, suivreFlux } from "./flux.js";
import { lireTraces, noterTrace, retirerTrace, viderTraces } from "./historique.js";
import Lectures from "./lectures.jsx";

/* ---------- Contenu ---------- */
const PHASES = [
  { id: "p1", nom: "Survoler", but: "Titre, résumé, introduction, intertitres, conclusion. Rien d'autre.", question: "Mérite-t-il une lecture complète ?" },
  { id: "p2", nom: "Lire", but: "Le corps du texte, les figures et les tableaux. Laissez les détails de preuve.", question: "Que démontrent vraiment les données ?" },
  { id: "p3", nom: "Critiquer", but: "Les hypothèses, les biais, ce que les auteurs ne disent pas.", question: "Qu'est-ce que j'en garde pour la thèse ?" },
];
const PAUSES = [
  { id: "pause", nom: "Pause", but: "Levez-vous et regardez au loin.", question: "S'il ne vaut pas une lecture complète, écartez-le." },
  { id: "pause", nom: "Pause", but: "Levez-vous et regardez au loin.", question: "Au retour, on passe à la critique." },
];
const ETAPES = [PHASES[0], PAUSES[0], PHASES[1], PAUSES[1], PHASES[2]];
const FIN = ETAPES.length;
const TEINTES = {
  p1: ["#1B4B8F", "#113463"], p2: ["#14574A", "#0C3B32"], p3: ["#6B2145", "#48142E"],
  fin: [MARINE, "#141E2C"],
};
const DEFAUT = { p1: 10, p2: 25, p3: 15, pause: 5, decors: [0, 1], son: true, pausePlein: true, lecteur: "", sons: ["horloge"], horloge: "classique", sourate: 55, recitateur: "alafasy", volume: 70, plein: true, auto: true, tempsCache: false };
const CLE = "pomodoro-lecture-v1";

const enMin = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const MOI = Math.random().toString(36).slice(2); // cet onglet
const ecrire = (o) => {
  try {
    const autre = localStorage.getItem(`${CLE}-onglet`);
    if (document.hidden && autre && autre !== MOI) return true; // un onglet caché n'écrase pas celui où l'on travaille
    localStorage.setItem(CLE, JSON.stringify(o)); if (autre !== MOI) localStorage.setItem(`${CLE}-onglet`, MOI); return true;
  } catch { return false; }
};
const minutes = (i, r) => (ETAPES[i] ? r[ETAPES[i].id] : 0);
const duree = (i, r) => minutes(i, r) * 60000;
const borne = (v, a, b) => Math.min(b, Math.max(a, v));
// Une mémoire abîmée ou ancienne ne doit jamais bloquer l'ouverture : on garde ce qui est valable, le reste repart à neuf
const objet = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : {});
const chaine = (x) => (typeof x === "string" || typeof x === "number" ? String(x) : "");
const TROP_LOURD = "Article ouvert, mais trop lourd pour être gardé sur cet appareil. Ne fermez pas la page : vos notes resteront, pas le PDF.";
const nombre = (x, a, b, d) => (Number.isFinite(x) ? borne(x, a, b) : d);
const suite = (x, n) => Array.isArray(x) && x.length === n && x.every(Number.isFinite);
function marqueSaine(m) {
  const { id, page } = objet(m), rects = (Array.isArray(m?.rects) ? m.rects : []).filter((r) => suite(r, 5)), marque = Object.hasOwn(MARQUEURS, m?.marque) && suite(m.point, 2) ? m.marque : "";
  if (!id || !(page >= 1) || (!rects.length && !marque)) return [];
  return [{ ...m, id: String(id), rects, marque, texte: chaine(m.texte), note: chaine(m.note), section: SECTIONS.some((x) => x.cle === m.section) ? m.section : "", phase: PHASES.some((x) => x.id === m.phase) ? m.phase : "p1", couleur: /^#[\da-f]{6}$/i.test(m.couleur) ? m.couleur : undefined }];
}
function lire() {
  let g; try { g = objet(JSON.parse(localStorage.getItem(CLE))); } catch { return {}; }
  if (g.r) {
    const r = { ...g.r }; g.r = r;
    for (const [k, d] of Object.entries(DEFAUT)) if (k in r) {
      if (typeof d === "number") r[k] = Math.round(nombre(r[k], k === "volume" ? 0 : 1, { volume: 100, pause: 30, sourate: 114 }[k] || 99, d));
      else if (typeof d === "boolean" ? typeof r[k] !== "boolean" : typeof d === "string" && typeof r[k] !== "string") r[k] = d;
    }
    if (r.sons && !Array.isArray(r.sons)) r.sons = DEFAUT.sons;
    if (!suite(r.decors, 2) || r.decors.some((k) => k < 0 || k % 1)) r.decors = DEFAUT.decors;
  }
  const t = objet(g.temps), f = objet(g.fiche), a = objet(g.aSauver), v = objet(g.retour), juste = Number.isInteger(g.etape) && g.etape >= 0 && g.etape <= FIN, etape = juste ? g.etape : 0;
  const total = duree(etape, { ...DEFAUT, ...g.r });
  return {
    ...g, etape, reste: juste ? nombre(g.reste, g.chrono ? -Infinity : 0, etape === FIN ? total : Math.max(total, 6 * 3600e3), total) : total, temps: Object.fromEntries(Object.keys(NEUF).map((k) => [k, nombre(t[k], 0, Infinity, 0)])),
    debut: nombre(g.debut, 0, Date.now(), null), titre: chaine(g.titre), article: chaine(g.article), marques: (Array.isArray(g.marques) ? g.marques : []).flatMap(marqueSaine), position: suite(g.position, 2) ? g.position : undefined,
    fiche: { ...VIDE, ...Object.fromEntries(Object.keys(VIDE).map((k) => [k, chaine(f[k])])), note: Math.round(nombre(f.note, 0, 5, 0)), type: TYPES.includes(f.type) ? f.type : VIDE.type, etat: ETATS.includes(f.etat) ? f.etat : "" },
    aSauver: { fiche: !!a.fiche, pdf: !!a.pdf }, retour: { n: nombre(v.n, 0, 1e6, 0), ...(Number.isFinite(v.seuil) && { seuil: v.seuil }), ...(v.fini && { fini: true }) },
  };
}

/* ---------- Minuteur : calé sur l'horloge, donc sans dérive ---------- */
const NEUF = { p1: 0, p2: 0, p3: 0, pause: 0 };
// Ajoute au compteur de la phase le temps réellement passé depuis le dernier départ
function solder(s) {
  if (!s.fin || s.etape === FIN) return s;
  const la = s.chrono ? Date.now() : Math.min(Date.now(), s.fin), id = ETAPES[s.etape].id;
  return { ...s, depuis: la, temps: { ...s.temps, [id]: s.temps[id] + Math.max(0, la - s.depuis) } };
}
function avancer(s, r) {
  const i = s.etape + 1, d = duree(i, r);
  return { ...s, depuis: Date.now(), etape: i, reste: d, fin: i < FIN && r.auto && s.fin ? Date.now() + d : null, cloche: s.cloche + 1 };
}
function reducteur(s0, a) {
  const s = ["stop", "aller", "ecarter", "terminer", "bascule"].includes(a.t) || (a.t === "tic" && !s0.chrono && s0.fin && s0.fin <= Date.now()) ? solder(s0) : s0;
  switch (a.t) {
    case "jouer": return s.etape === FIN ? s : { ...s, fin: Date.now() + s.reste, depuis: Date.now(), debut: s.debut || Date.now() };
    case "stop": return s.fin ? { ...s, reste: s.chrono ? s.fin - Date.now() : Math.max(0, s.fin - Date.now()), fin: null } : s;
    case "ecarter": return { ...s, etape: FIN, reste: 0, fin: null, ecarte: true };
    case "aller": return { ...s, ecarte: s.ecarte && a.i === FIN, depuis: Date.now(), etape: a.i, reste: duree(a.i, a.r), fin: s.fin && a.i < FIN ? Date.now() + duree(a.i, a.r) : null };
    // Refaire l'étape : son temps repart à zéro, et le minuteur continue s'il tournait
    case "refaire": { if (s.etape === FIN) return s; const reste = duree(s.etape, a.r), id = ETAPES[s.etape].id; return { ...s, reste, fin: s.fin ? Date.now() + reste : null, depuis: Date.now(), temps: { ...s.temps, [id]: 0 } }; }
    case "absence": return s.fin ? { ...s, fin: s.fin + a.ms, depuis: s.depuis + a.ms } : s; // chrono : le temps passé loin de l'ordinateur n'est pas de la lecture
    case "plus": return s.etape === FIN ? s : { ...s, reste: s.reste + a.ms, fin: s.fin ? s.fin + a.ms : null };
    case "debut": { const reste = duree(0, a.r); return { ...s, etape: 0, reste, fin: s.fin ? Date.now() + reste : null, depuis: Date.now(), debut: Date.now(), temps: NEUF, ecarte: false }; }
    case "zero": return { ...s, temps: NEUF, debut: null, ecarte: false, chrono: false, etape: 0, reste: duree(0, a.r), fin: null };
    case "remettre": return { ...a.s, fin: null, cloche: s.cloche }; // après la visite guidée
    // Une durée modifiée s'applique tout de suite, même à une phase entamée :
    // on garde le temps déjà écoulé, et si la nouvelle durée est dépassée, la phase repart à neuf.
    case "regler": {
      const vieux = duree(s.etape, a.avant), neuf = duree(s.etape, a.r);
      if (s.etape === FIN || vieux === neuf) return s;
      const ecoule = vieux - (s.fin ? s.fin - Date.now() : s.reste);
      const reste = s.chrono || ecoule < neuf ? neuf - ecoule : neuf;
      return { ...s, reste, fin: s.fin ? Date.now() + reste : null };
    }
    case "tic": {
      if (!s.fin) return s;
      const reste = s.fin - Date.now();
      if (reste > 0 || s.chrono) return { ...s, reste };
      return avancer(s, a.r);
    }
    // Chrono : c'est le lecteur qui décide de la fin de l'étape
    case "terminer": return s.etape === FIN ? s : avancer(s, a.r);
    // Pomodoro <-> chrono en gardant le temps déjà passé sur l'étape
    case "bascule": {
      if (s.etape === FIN) return s;
      const chrono = !s.chrono; let reste = s.fin ? s.fin - Date.now() : s.reste;
      if (!chrono && reste <= 0) reste = duree(s.etape, a.r);
      return { ...s, chrono, reste, fin: s.fin ? Date.now() + reste : null };
    }
    default: return s;
  }
}

/* ---------- Son ---------- */
let audio, sortie, busTic, battements = null, dernierTic = 0, dernierSon = 0, niveau = 0.7;
function preparerSon() {
  try {
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "playback" }); // grande réserve : pas de son haché quand l'ordinateur travaille
      sortie = audio.createGain(); sortie.gain.value = niveau; sortie.connect(audio.destination);
    }
    audio.resume();
  } catch {}
}
const reglerNiveau = (v) => { niveau = v; if (sortie) sortie.gain.setTargetAtTime(v, audio.currentTime, 0.02); };

// Vraie horloge enregistrée : six battements, 32 kHz, 16 bits.
// Source : cmorris035, freesound.org/s/202932 (CC0), son de GNOME Pomodoro.
const HORLOGES = { classique: { nom: "Classique", pas: 1000 }, rapide: { nom: "Rapide", pas: 500 } };
const DUREE_TIC = 7040;
function chargerTics() {
  const o = atob(TICS), v = new DataView(new ArrayBuffer(o.length));
  for (let i = 0; i < o.length; i++) v.setUint8(i, o.charCodeAt(i));
  battements = Array.from({ length: o.length / 2 / DUREE_TIC }, (_, k) => {
    const b = audio.createBuffer(1, DUREE_TIC, 32000), d = b.getChannelData(0);
    for (let i = 0; i < DUREE_TIC; i++) d[i] = v.getInt16((k * DUREE_TIC + i) * 2, true) / 32768;
    return b;
  });
}
function battre(quand, n) {
  if (!battements) chargerTics();
  const src = audio.createBufferSource();
  src.buffer = battements[((n % battements.length) + battements.length) % battements.length]; src.connect(busTic); src.start(quand);
}
const ouvrirBus = () => { if (!busTic) { busTic = audio.createGain(); busTic.connect(sortie); } };
function programmerTic(fin, nom, libre) {
  if (!audio || audio.state !== "running") return;
  ouvrirBus();
  const { pas } = HORLOGES[nom], la = Date.now(), depart = Math.max(la + 15, dernierTic + pas / 2);
  for (let k = Math.floor((fin - depart) / pas); libre || k > 0; k--) {
    const quand = fin - k * pas;
    if (quand > la + 3000) break;
    // L'horloge du système et celle du son avancent par à-coups différents : on lisse pour un battement régulier
    let t = audio.currentTime + (quand - la) / 1000; const attendu = dernierSon + (quand - dernierTic) / 1000;
    if (dernierTic && Math.abs(t - attendu) < 0.04) t = attendu + (t - attendu) * 0.1;
    battre(Math.max(t, audio.currentTime), k); dernierTic = quand; dernierSon = t;
  }
}
function taireTic() { if (busTic) busTic.disconnect(); busTic = null; dernierTic = 0; }

function sonner(notes) {
  if (!audio) return;
  notes.forEach((f, i) => [1, 2.76].forEach((h, k) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.32;
    o.frequency.value = f * h;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(k ? 0.05 : 0.22, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (k ? 0.7 : 1.9));
    o.connect(g).connect(sortie); o.start(t); o.stop(t + 2);
  }));
}

/* ---------- L'article qui se surligne ---------- */
function construire() {
  const base = [], p1 = [], p2 = [];
  const ligne = (x, y, w, h, passe) => { const e = { x, y, w, h }; base.push(e); (passe === 1 ? p1 : p2).push(e); };
  ligne(48, 56, 440, 22, 1); ligne(48, 88, 300, 22, 1);
  base.push({ x: 48, y: 128, w: 210, h: 6 });
  [504, 492, 504, 470, 320].forEach((w, i) => ligne(48, 160 + i * 16, w, 7, 1));
  const colonne = (x, blocs) => {
    let y = 268, n = 0;
    blocs.forEach(([type, v, passe]) => {
      if (type === "h") { y += 8; ligne(x, y, v, 11, 1); y += 26; }
      if (type === "l") { for (let i = 0; i < v; i++) { ligne(x, y, i === v - 1 ? 130 : 240 - ((++n * 37) % 22), 7, passe || 2); y += 16; } y += 6; }
      if (type === "f") { const e = { x, y, w: 240, h: v, fig: x < 100 ? 1 : 2 }; base.push(e); p2.push(e); y += v + 18; }
    });
  };
  colonne(48, [["h", 110], ["l", 8, 1], ["h", 90], ["l", 9], ["f", 120], ["l", 6], ["h", 130], ["l", 11]]);
  colonne(312, [["l", 6], ["f", 150], ["l", 9], ["h", 100], ["l", 9], ["h", 120], ["l", 6, 1], ["h", 80], ["l", 5, 1]]);
  const chrono = (l) => { let c = 0; const t = l.reduce((s, e) => s + (e.fig ? 420 : e.w), 0); return l.map((e) => { const d = c / t; c += e.fig ? 420 : e.w; return { ...e, d, f: c / t }; }); };
  return { base, p1: chrono(p1), p2: chrono(p2) };
}
const PAGE = construire();
const ENCRE = [
  { d: "M40 300 C28 302 30 330 30 352 C30 376 28 400 40 404", y: 350 },
  { d: "M44 527 C120 520 210 533 292 524 M46 533 C130 528 190 536 250 531", y: 527 },
  { d: "M170 590 C110 580 60 610 62 650 C66 706 250 712 284 660 C300 610 230 582 150 594", y: 650 },
  { d: "M20 800 C20 780 40 780 39 796 C38 808 28 808 28 822 M28 832 L28 834", y: 810 },
  { d: "M310 300 C380 294 470 306 556 298", y: 300 },
  { d: "M440 420 C480 392 530 400 536 436 C540 470 470 486 440 462 C420 446 426 428 452 416 M536 436 C560 430 572 420 580 402", y: 440 },
  { d: "M560 640 C574 642 570 670 570 690 C570 716 574 740 560 742", y: 690 },
  { d: "M312 806 C400 800 480 812 552 804 M312 822 C380 816 450 828 520 820", y: 810 },
  { d: "M574 850 L574 884 M574 896 L574 898", y: 870 },
  { d: "M304 946 C420 930 566 940 564 990 C562 1040 320 1046 302 1000 C296 970 330 948 390 944", y: 990 },
];

function Article({ etape, avance, ecarte, vue }) {
  const k = [0, 2, 4].map((i) => (ecarte && i > 0 ? 0 : etape > i ? 1 : etape === i ? avance : 0));
  const actif = etape === 0 ? PAGE.p1 : etape === 2 ? PAGE.p2 : null;
  let pointe = null;
  if (actif) {
    const e = actif.find((e) => avance < e.f) || actif[actif.length - 1];
    const q = borne((avance - e.d) / (e.f - e.d), 0, 1);
    pointe = { x: e.x + e.w * q, y: e.y + e.h / 2 };
  } else if (etape === 4) {
    const e = ENCRE[Math.min(ENCRE.length - 1, Math.floor(avance * ENCRE.length))];
    pointe = { x: 300, y: e.y, cache: true };
  }
  const pan = vue ? borne((pointe?.y || 0) / 1130 - vue * 0.5, 0, 1 - vue) : etape === FIN ? 0 : pointe ? borne((pointe.y - 330) / 1130, 0, 0.42) : 0;
  const surligner = (l, q, c) => l.map((e, i) => {
    const r = borne((q - e.d) / (e.f - e.d), 0, 1);
    return r > 0 && <rect key={i} x={e.x - 5} y={e.y - 4} width={(e.w + 10) * r} height={e.h + 8} rx="2.5" fill={c} />;
  });
  return (
    <div className="feuille" style={{ "--pan": `${-pan * 100}%` }} aria-hidden="true">
      <svg viewBox="0 0 600 1130">
        <rect width="600" height="1130" fill="#FBFCFD" />
        {surligner(PAGE.p1, k[0], "#FFD93B")}
        {surligner(PAGE.p2, k[1], "#8CEBC0")}
        {PAGE.base.map((e, i) => e.fig ? (
          <g key={i} stroke="#77818F" fill="none" strokeWidth="2">
            <rect x={e.x} y={e.y} width={e.w} height={e.h} stroke="#A9B2BE" />
            {e.fig === 1
              ? [34, 58, 46, 82, 70, 94].map((h, j) => <rect key={j} x={e.x + 20 + j * 35} y={e.y + e.h - 10 - h} width="22" height={h} fill="#77818F" stroke="none" />)
              : <><path d={`M${e.x + 18} ${e.y + 126} C${e.x + 70} ${e.y + 120} ${e.x + 90} ${e.y + 40} ${e.x + 222} ${e.y + 24}`} strokeWidth="4" /><path d={`M${e.x + 18} ${e.y + 130} C${e.x + 90} ${e.y + 126} ${e.x + 130} ${e.y + 88} ${e.x + 222} ${e.y + 76}`} strokeDasharray="7 6" /></>}
          </g>
        ) : <rect key={i} x={e.x} y={e.y} width={e.w} height={e.h} rx="1.5" fill={e.h > 8 ? "#2B3240" : "#8D97A5"} />)}
        {ENCRE.map((e, i) => {
          const r = borne(k[2] * ENCRE.length - i, 0, 1);
          return r > 0 && <path key={i} d={e.d} pathLength="1" strokeDasharray="1 1" strokeDashoffset={1 - r} fill="none" stroke="#E0246A" strokeWidth="5" strokeLinecap="round" />;
        })}
        {pointe && !pointe.cache && (
          <g className="feutre" style={{ transform: `translate(${pointe.x + 5}px, ${pointe.y}px)` }}>
            <g transform="rotate(38)">
              <path d="M-6 0 L6 -5 L8 -22 L-8 -22 Z" fill={etape === 0 ? "#E5B800" : "#3FBF8A"} />
              <path d="M-9 -22 H9 L15 -46 H-15 Z" fill="#1A1F2B" />
              <rect x="-15" y="-170" width="30" height="124" rx="4" fill={etape === 0 ? "#FFD93B" : "#8CEBC0"} />
              <rect x="-15" y="-120" width="30" height="34" fill="#1A1F2B" />
            </g>
          </g>
        )}
      </svg>
    </div>
  );
}

// Vignettes des deux PDF à emporter
const Vignette = ({ type }) => <svg className="vignette" viewBox="0 0 44 56" aria-hidden="true"><path d="M2 2 H31 L42 13 V54 H2Z" fill="#fff" stroke="#1E2B3D" strokeWidth="2.5" strokeLinejoin="round" /><path d="M31 2 V13 H42" fill="#DDE4EC" stroke="#1E2B3D" strokeWidth="2.5" strokeLinejoin="round" />
  {type === "fiche" ? <><path d="M9 14 H24" stroke="#FD5051" strokeWidth="5" /><path d="M9 25 H35 M9 32 H35 M9 39 H35 M9 46 H26" stroke="#8D97A5" strokeWidth="3" /></>
    : <><path d="M9 20 H35" stroke="#FFD93B" strokeWidth="8" /><path d="M9 38 H28" stroke="#8CEBC0" strokeWidth="8" /><path d="M9 20 H35 M9 29 H35 M9 38 H35 M9 47 H22" stroke="#77818F" strokeWidth="2.6" /></>}</svg>;

/* ---------- Sablier : le niveau du sable suit le volume réel restant ---------- */
const VERRE = "M18 14 H82 V30 C82 52 53.5 60 53.5 75 C53.5 90 82 98 82 120 V136 H18 V120 C18 98 46.5 90 46.5 75 C46.5 60 18 52 18 30 Z";
const AIRES = (() => {
  const large = []; // largeur du bulbe pour chaque y de 14 à 75
  for (let y = 14; y <= 75; y += 0.5) {
    let w = 64;
    if (y > 30) { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const t = (a + b) / 2, u = 1 - t; (u * u * u * 30 + 3 * u * u * t * 52 + 3 * u * t * t * 60 + t * t * t * 75 < y) ? (a = t) : (b = t); } const t = a, u = 1 - t; w = 2 * (u * u * u * 82 + 3 * u * u * t * 82 + 3 * u * t * t * 53.5 + t * t * t * 53.5 - 50); }
    large.push([y, w * 0.5]);
  }
  return large;
})();
const PLEIN = AIRES.reduce((s, [y, a]) => s + (y >= 26 ? a : 0), 0);
function niveaux(avance) {
  let c = 0, haut = 75, bas = 136;
  for (let i = AIRES.length - 1; i >= 0 && c < PLEIN * (1 - avance); i--) { c += AIRES[i][1]; haut = AIRES[i][0]; }
  c = 0;
  for (let i = 0; i < AIRES.length && c < PLEIN * avance; i++) { c += AIRES[i][1]; bas = 150 - AIRES[i][0]; }
  return [haut, bas];
}
let numero = 0;
function Sablier({ avance, coule }) {
  const id = useMemo(() => "verre" + ++numero, []);
  const [haut, bas] = niveaux(avance);
  const creux = Math.min(9, (75 - haut) * 0.3), bosse = Math.min(9, (136 - bas) * 0.9 + 1);
  return (
    <svg className={`sablier ${coule ? "coule" : ""}`} viewBox="0 0 100 150" aria-hidden="true">
      <defs><clipPath id={id}><path d={VERRE} /></clipPath></defs>
      <path d={VERRE} fill="currentColor" opacity=".13" />
      <g clipPath={`url(#${id})`} fill="var(--sable)">
        {avance < 1 && <path d={`M10 ${haut} Q50 ${haut + creux * 2} 90 ${haut} V76 H10 Z`} />}
        {avance > 0 && <path d={`M10 ${bas + 3} Q50 ${bas - bosse * 2 + 3} 90 ${bas + 3} V140 H10 Z`} />}
        {coule && avance < 1 && <>
          <line className="filet" x1="50" x2="50" y1="72" y2={bas - 1} stroke="var(--sable)" strokeWidth="3" />
          {[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} className="grain" cx={50 + [-3, 3, -1, 4, -4, 1][i]} cy="76" r="1.5" style={{ "--chute": `${bas - 78}px`, "--ecart": `${[-9, 8, -4, 13, -14, 5][i]}px`, animationDelay: `${-i * 0.15}s` }} />)}
        </>}
      </g>
      <path d={VERRE} fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
      <path d="M26 26 V34 C26 42 30 48 35 53" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".55" />
      <path d="M10 9 H90 M10 141 H90" stroke="currentColor" strokeWidth="10" strokeLinecap="round" />
    </svg>
  );
}

/* ---------- Petits composants ---------- */
const Icone = ({ d }) => <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const I = {
  son: "M4 9v6h4l5 4V5L8 9H4M17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12", muet: "M4 9v6h4l5 4V5L8 9H4M17 9.5l5 5M22 9.5l-5 5",
  inverse: "M4 5v5h5M4.6 10A8 8 0 1 1 4 14M12 8.5V13l3 2",
  regl: "M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5", plein: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5", reduit: "M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5",
  mini: "M3 5h18v14H3zM12 12h6v4h-6z",
};
const Bouton = ({ label, d, ...p }) => <button className="ico" aria-label={label} title={label} {...p}><Icone d={d} /></button>;

function Compteur({ label, v, max, set }) {
  const [texte, setTexte] = useState(null); // saisie en cours, avant validation
  // Validée à la sortie du champ : appliquer chaque chiffre tapé ferait passer la phase par une durée de 3 min avant 30
  const valider = () => { const n = parseInt(texte, 10); if (n >= 0) set(borne(n, 1, max)); setTexte(null); };
  return (
    <div className="reglage"><span>{label}</span>
      <div className="pas">
        <button aria-label={`${label} : moins une minute`} onClick={() => set(Math.max(1, v - 1))}>−</button>
        <input type="number" inputMode="numeric" min="1" max={max} aria-label={`${label}, en minutes`} value={texte ?? v}
          onFocus={(e) => e.target.select()} onChange={(e) => setTexte(e.target.value)} onBlur={valider} onKeyDown={(e) => { if (e.key === "Enter") valider(); }} />
        <span>min</span>
        <button aria-label={`${label} : plus une minute`} onClick={() => set(Math.min(max, v + 1))}>+</button>
      </div>
    </div>
  );
}
const Choix = ({ label, v, set }) => <label className="reglage"><span>{label}</span><input type="checkbox" checked={v} onChange={(e) => set(e.target.checked)} /></label>;

/* ---------- Fiche de lecture ---------- */
const ETATS = ["Lu", "À relire", "Écarté"];
const TYPES = ["Article", "Article de synthèse", "Conférence", "Thèse", "Livre ou chapitre", "Autre"];
const VIDE = { doi: "", etat: "", idee: "", auteurs: "", annee: "", source: "", type: "Article", mots: "", note: 0, probleme: "", methode: "", resultats: "", limites: "", these: "", contribution: "", perspectives: "", piste: "" };
// La synthèse suit les trois phases : on note au fil de la lecture
const SECTIONS = [
  { cle: "probleme", phase: "p1", nom: "Problème et objectif", court: "Problème", aide: "Quelle question, pour quel besoin ?" },
  { cle: "contribution", phase: "p1", nom: "Contribution", court: "Contribution", aide: "Ce que l'article apporte de neuf" },
  { cle: "methode", phase: "p2", nom: "Méthode et données", court: "Méthode", aide: "Approche, matériel, taille de l'échantillon" },
  { cle: "resultats", phase: "p2", nom: "Résultats clés", court: "Résultats", aide: "Les chiffres à retenir" },
  { cle: "limites", phase: "p3", nom: "Limites et biais", court: "Limites", aide: "Ce qui fragilise les conclusions" },
  { cle: "perspectives", phase: "p3", nom: "Perspectives", court: "Perspectives", aide: "Suites proposées par les auteurs" },
  { cle: "these", phase: "p3", nom: "Intérêt pour la thèse", court: "Intérêt thèse", aide: "Où et comment je m'en sers" },
  { cle: "piste", phase: "p3", nom: "Piste à creuser", court: "Piste", aide: "Une idée qui me vient en lisant" },
];
const extraireDoi = (t) => (t.match(/10\.\d{4,9}\/[^\s"<>]+/) || [""])[0].replace(/[.,;)]+$/, "");
const brut = (t) => new DOMParser().parseFromString(String(t || ""), "text/html").body.textContent.replace(/\s+/g, " ").trim();
// Registre public Crossref : seul le DOI ou le titre est envoyé, et seulement quand on clique ou qu'on colle un DOI
const mots = (t) => new Set(brut(t).toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((x) => x.length > 2));
async function chercherTitre(titre) {
  const x = await fetch(`https://api.crossref.org/works?rows=3&query.bibliographic=${encodeURIComponent(titre.slice(0, 300))}`, { signal: AbortSignal.timeout(12000) });
  if (!x.ok) throw new Error("reseau");
  const a = mots(titre);
  for (const m of (await x.json()).message.items) { const b = mots(m.title?.[0]), n = [...a].filter((k) => b.has(k)).length; if (a.size && (2 * n) / (a.size + b.size) > 0.85) return { ...decrire(m), doi: m.DOI }; }
  throw new Error("titre");
}
async function chercherDoi(doi) {
  const x = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, { signal: AbortSignal.timeout(12000) });
  if (x.status === 404) throw new Error("absent");
  if (!x.ok) throw new Error("reseau");
  return decrire((await x.json()).message);
}
function decrire(m) {
  const type = { "journal-article": "Article", "proceedings-article": "Conférence", dissertation: "Thèse", book: "Livre ou chapitre", "book-chapter": "Livre ou chapitre" }[m.type] || "Autre";
  return { titre: brut(m.title?.[0]), auteurs: (m.author || []).map((a) => brut([a.given, a.family].filter(Boolean).join(" ") || a.name)).join(", "), annee: String(m.issued?.["date-parts"]?.[0]?.[0] || ""), source: brut(m["container-title"]?.[0] || m.publisher), type };
}

// Passages envoyés depuis l'article, avec leur page
const Extraits = ({ marques, voir }) => marques.length > 0 && <ul className="extraits">{marques.map((m) => <li key={m.id}><button type="button" onClick={(x) => { x.preventDefault(); voir?.(m); }}>
  <mark style={habit(m)}>{m.texte || "Zone marquée"}</mark> <em>p. {m.page}</em>{m.note && <span>{m.note}</span>}</button></li>)}</ul>;

/* La feuille devient la fiche : une page à remplir */
function Notes({ phase, fiche, noter, titre, setTitre, chercher, cherche, fermer, marques = [], voir, ouvert }) {
  const tout = !phase, ref = tout || phase === "p1";
  const champ = (cle, nom, aide, plus) => <label className={`champ ${plus || ""}`}><span>{nom}</span><input id={`note-${cle}`} autoComplete="off" value={fiche[cle]} placeholder={aide} onChange={(x) => noter(cle, x.target.value)} /></label>;
  return (
    <div className="notes" role="region" aria-label="Fiche de lecture">
      <div className="notes-tete"><h2>Fiche de lecture</h2>{fermer && <button onClick={fermer}>Fermer</button>}</div>
      {ref && <div className="reference">
        <label className="champ large"><span>DOI ou lien</span>
          <div className="doi"><input id="note-doi" autoComplete="off" spellCheck={false} value={fiche.doi} placeholder="10.1000/xyz" onChange={(x) => noter("doi", x.target.value)} onPaste={(x) => { const d = extraireDoi(x.clipboardData.getData("text")); if (d) { x.preventDefault(); noter("doi", d); chercher(d); } }} />
            <button disabled={cherche} onClick={() => chercher()}>{cherche ? "Recherche…" : ouvert ? "Trouver la référence" : "Trouver l'article"}</button></div>
          <small>{ouvert ? "Collez un DOI, ou écrivez juste le titre : auteurs, revue et année se remplissent." : "Collez un DOI ou écrivez le titre : la référence se remplit et l'article s'ouvre s'il est en accès libre."}</small></label>
        <label className="champ large"><span>Titre</span><textarea id="note-titre" rows="1" value={titre} onChange={(x) => setTitre(x.target.value.replace(/\n/g, " "))} /></label>
        {champ("auteurs", "Auteurs", "", "large")}
        {champ("source", "Revue, conférence ou université", "")}
        {champ("annee", "Année", "")}
        {champ("mots", "Mots-clés", "")}
        <label className="champ"><span>Type</span><select id="note-type" value={fiche.type} onChange={(x) => noter("type", x.target.value)}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
      </div>}
      {SECTIONS.filter((x) => tout || x.phase === phase).map((x) => (
        <label key={x.cle} className="champ section"><span className="trait" style={{ background: TEINTES_SECTION[x.cle].fond, boxShadow: `inset 0 -2px ${TEINTES_SECTION[x.cle].trait}` }}>{x.nom}</span>
          <textarea id={`note-${x.cle}`} rows="3" value={fiche[x.cle]} placeholder={x.aide} onChange={(ev) => noter(x.cle, ev.target.value)} />
          <Extraits marques={marques.filter((m) => m.section === x.cle)} voir={voir} /></label>
      ))}
    </div>
  );
}
// « Fiche de lecture PoFiMa - Titre.pdf » : sans les signes que Windows refuse
function nommer(genre, titre) {
  let t = titre.replace(/[\u0000-\u001f<>:"/\\|?*]+/g, " ").replace(/\s+/g, " ").trim();
  if (t.length > 110) t = t.slice(0, 110).replace(/\s+\S*$/, "");
  while (new TextEncoder().encode(t).length > 190) t = [...t].slice(0, -1).join(""); // certains systèmes comptent en octets : un titre chinois ou arabe pèse plus
  return `${genre} PoFiMa - ${t.replace(/[. ]+$/, "") || "Sans titre"}.pdf`;
}
const bureau = window.bureau; // présent seulement dans le programme Windows
const SITE = "https://pofima.pages.dev", VERSION = "VERSION_SITE", DATE_VERSION = +"DATE_SITE";
const DERNIER = "pofima-dernier-lien", dernierLien = () => { try { return localStorage.getItem(DERNIER) || ""; } catch { return ""; } }, retenirLien = (t) => { try { localStorage.setItem(DERNIER, t.slice(0, 500)); } catch {} };
const LIEN = /^https?:\/\/|10\.\d{4,9}\/|arxiv|^[\w-]+(\.[\w-]+)+\//i;
const ENCADRE = window.self !== window.top; // aperçu intégré : les téléchargements y sont bloqués

/* ---------- Application ---------- */
function App() {
  const garde = useMemo(lire, []);
  const [accueil, setAccueil] = useState(!garde.accueil);
  const [guide, setGuide] = useState(!!garde.accueil && !garde.guide), [guideVu, setGuideVu] = useState(!!garde.guide);
  const finAccueil = useRef((passe) => { setAccueil(false); if (passe === true) { setGuideVu(true); setAvis("La visite guidée reste disponible dans les réglages."); } else setGuide(true); }).current;
  const [r, setR] = useState(() => { const x = { ...DEFAUT, ...garde.r }; if (garde.r && !garde.r.sons) x.sons = garde.r.tictac === false ? [] : ["horloge"]; x.sons = x.sons.map((k) => (k === "piano" ? "oiseaux" : k)).filter((k) => SONS[k]).slice(-1); return HORLOGES[x.horloge] ? x : { ...x, horloge: "classique" }; });
  const [sonsOuvert, setSonsOuvert] = useState(false), [ecoute, setEcoute] = useState(false), // son choisi : il joue aussi sans minuteur, jamais au chargement
    essaiRef = useRef(0), [conseils, setConseils] = useState(false);
  const [retour, setRetour] = useState(garde.retour || {}), [avisOuvert, setAvisOuvert] = useState(false);
  const [titre, setTitre] = useState(garde.titre || "");
  const [s, agir] = useReducer(reducteur, null, () => {
    const etape = garde.etape ?? 0;
    return { etape, reste: garde.reste ?? duree(etape, DEFAUT), fin: null, cloche: 0, depuis: 0, temps: { ...NEUF, ...garde.temps }, debut: garde.debut || null, ecarte: !!garde.ecarte, chrono: !!garde.chrono };
  });
  const [fiche, setFiche] = useState({ ...VIDE, ...garde.fiche });
  const [notes, setNotes] = useState(false), [pris, setPris] = useState({});
  const [cherche, setCherche] = useState(false);
  const [enregistre, setEnregistre] = useState("");
  const depot = useRef(null);
  /* L'article ouvert et ses marques */
  const [pdf, setPdf] = useState(null), [charge, setCharge] = useState(false), [survol, setSurvol] = useState(false);
  const [marques, poserMarques] = useState(garde.marques || []), passe = useRef([]);
  const [grand, setGrand] = useState(false), [relire, setRelire] = useState(false), [cote, setCote] = useState(() => innerWidth > 900), [onglet, setOnglet] = useState("marques");
  const [choisie, setChoisie] = useState(null), [cible, setCible] = useState(null), position = useRef(garde.position), choixPdf = useRef(null);
  useEffect(() => {
    if (!sonsOuvert) return; const f = (x) => { if (!x.target.closest(".panneau-sons, .bouton-sons")) setSonsOuvert(false); };
    addEventListener("pointerdown", f); return () => removeEventListener("pointerdown", f);
  }, [sonsOuvert]);
  useEffect(() => {
    if (!conseils) return; const f = (x) => { if (!x.target.closest(".conseils, .bouton-conseils")) setConseils(false); };
    addEventListener("pointerdown", f); return () => removeEventListener("pointerdown", f);
  }, [conseils]);
  // Ouvert au clavier, un panneau prend le focus et le rend au bouton en se fermant
  const declencheur = useRef(null);
  useEffect(() => {
    const b = declencheur.current; if (!b) return;
    if (sonsOuvert || conseils) document.querySelector(".panneau-sons")?.focus();
    else { declencheur.current = null; if (document.activeElement === document.body) b.focus(); }
  }, [sonsOuvert, conseils]);
  const [aSauver, setASauver] = useState(garde.aSauver || { fiche: false, pdf: false }), [question, setQuestion] = useState(null), confirmer = useRef(null);
  const exemple = useRef(false), pdfRef = useRef(null), lectureRef = useRef(false);
  // Un article arrive avec du retard : ces numéros disent si la demande est toujours la dernière
  const fichier = useRef(chaine(garde.fichier)); // numéro de cette lecture dans « Mes lectures »
  const demande = useRef(0), recherche = useRef(0), chargement = useRef(null), article = useRef(garde.article || "");
  const guideRef = useRef(guide), avantVisite = useRef(null), enAttente = useRef(null); guideRef.current = guide;
  // Une note tapée d'un trait s'annule en une fois, pas lettre par lettre
  const noteEnCours = useRef(""), refait = useRef([]);
  const setMarques = useRef((f) => { poserMarques((l) => {
    const n = typeof f === "function" ? f(l) : f; if (n === l) return n;
    const x = n.length === l.length ? n.filter((m, i) => m !== l[i]) : [], id = x.length === 1 && l.some((m) => m.id === x[0].id && m.note !== x[0].note) ? x[0].id : "";
    refait.current = []; if (!id || noteEnCours.current !== id) passe.current = [...passe.current.slice(-40), l]; noteEnCours.current = id; return n;
  }); setASauver({ fiche: true, pdf: true }); setEnregistre(""); }).current;
  const annuler = () => { noteEnCours.current = ""; const l = passe.current.pop(); if (l) { refait.current.push(etatRef.current.marques); poserMarques(l); setChoisie(null); setASauver({ fiche: true, pdf: true }); dire("Dernier changement annulé."); } };
  const refaire = () => { noteEnCours.current = ""; const l = refait.current.pop(); if (l) { passe.current.push(etatRef.current.marques); poserMarques(l); setChoisie(null); setASauver({ fiche: true, pdf: true }); dire("Changement rétabli."); } };
  useEffect(() => { if (question && confirmer.current && !confirmer.current.open) confirmer.current.showModal(); }, [question, accueil]);
  useEffect(() => { setRelire(false); setConseils(false); }, [s.etape]);
  useEffect(() => () => { pdf?.doc.loadingTask?.destroy?.(); }, [pdf]); // libère l'article qu'on quitte
  // Le titre s'affiche en entier : le champ suit la hauteur du texte
  const champTitre = useRef(null);
  useEffect(() => {
    // On réduit la police jusqu'à ce que tout tienne ; en dessous de 11 points, c'est la barre qui grandit
    const poserTete = () => { const h = champTitre.current?.closest("header"); h?.parentElement.style.setProperty("--tete", `${h.offsetHeight}px`); };
    const f = () => {
      const c = champTitre.current; if (!c) return; if (!c.offsetWidth) return poserTete(); const grandes = innerHeight > innerWidth, haut = lecture ? 54 : borne(innerHeight * (grandes ? 0.13 : 0.12), 46, 112);
      c.style.fontSize = ""; c.style.height = "0"; let t = parseFloat(getComputedStyle(c).fontSize);
      while (t > 11 && c.scrollHeight > haut) { t = Math.max(11, t - 0.5); c.style.fontSize = `${t}px`; }
      c.style.height = `${c.scrollHeight + 2}px`;
      poserTete();
    };
    let large = 0; const o = new ResizeObserver(([x]) => { if (Math.abs(x.contentRect.width - large) > 1) { large = x.contentRect.width; f(); } });
    f(); if (champTitre.current) o.observe(champTitre.current); addEventListener("resize", f); document.fonts?.ready.then(f); return () => { o.disconnect(); removeEventListener("resize", f); };
  }, [titre, accueil, s.etape, relire, grand, !!pdf]);
  const [plein, setPlein] = useState(false);
  const [calme, setCalme] = useState(false);
  const [avis, setAvis] = useState("");
  const [mini, setMini] = useState(null); useEffect(() => { if (accueil) mini?.close(); }, [accueil]); // la présentation remplace tout l'écran, mini-fenêtre comprise
  const dialogue = useRef(null);
  const rRef = useRef(r); rRef.current = r;
  const sRef = useRef(s); sRef.current = s;

  const fini = s.etape === FIN;
  const lecture = !!pdf && s.etape !== 1 && s.etape !== 3 && (fini ? relire : !grand);
  pdfRef.current = pdf; lectureRef.current = lecture;
  const e = fini ? { id: "fin", nom: s.ecarte ? "Article écarté" : "Article terminé" } : ETAPES[s.etape];
  const total = duree(s.etape, r);
  const chrono = s.chrono && !fini;
  const masque = r.tempsCache && !fini && e.id !== "pause"; // lire sans pression : le minuteur tourne, on ne le voit pas. En pause, le temps reste visible
  const part = 1 - s.reste / total; // en chrono, on s'approche de la fin sans jamais l'atteindre
  const avance = fini ? 1 : chrono && part > 0.8 ? 1 - 0.2 * Math.exp(-(part - 0.8) / 0.2) : borne(part, 0, 1);
  const sec = chrono ? Math.max(0, Math.floor((total - s.reste) / 1000)) : Math.ceil(s.reste / 1000), mm = String(Math.floor(sec / 60)).padStart(2, "0"), ss = String(sec % 60).padStart(2, "0");
  const actif = !!s.fin;
  const decor = e.id === "pause" ? DECORS[(r.decors || [0, 1])[s.etape === 1 ? 0 : 1] % DECORS.length] : null;
  const [fond, sombre] = decor ? [decor.fond, decor.sombre] : TEINTES[e.id];

  const clavier = useRef(null), ecrivait = useRef(0), clocheVue = useRef(s.cloche), dernierTic = useRef(0);
  if (clocheVue.current !== s.cloche) { clocheVue.current = s.cloche; if (/INPUT|TEXTAREA/.test(document.activeElement?.tagName) && document.activeElement.type !== "range") ecrivait.current = Date.now(); }
  const geste = useRef({ touche: 0, appui: false, dit: false });
  useEffect(() => {
    const g = geste.current, ecrire = () => { g.touche = Date.now(); }, bas = () => { g.appui = true; }, haut = () => { g.appui = false; };
    document.addEventListener("input", ecrire, true); addEventListener("pointerdown", bas, true); for (const k of ["pointerup", "pointercancel", "blur"]) addEventListener(k, haut, true);
    return () => { document.removeEventListener("input", ecrire, true); removeEventListener("pointerdown", bas, true); for (const k of ["pointerup", "pointercancel", "blur"]) removeEventListener(k, haut, true); };
  }, []);
  // Battement dans un worker : les onglets en arrière-plan ne le ralentissent pas
  useEffect(() => {
    const tic = () => {
      if (cede.current) return; // une autre fenêtre a la main : celle-ci ne fait plus rien
      const { son, sons, horloge } = rRef.current, { fin } = sRef.current;
      ticSons();
      if (son && sons.includes("horloge")) {
        if (fin) programmerTic(fin, horloge, sRef.current.chrono);
        else if (essaiRef.current) programmerTic(essaiRef.current, horloge, true); // sans minuteur : panneau ouvert ou son choisi
      }
      // Le temps est fini mais on écrit, on sélectionne ou on déplace : on attend que le geste soit terminé
      const s0 = sRef.current;
      if (s0.fin && !s0.chrono && s0.fin <= Date.now() && ETAPES[s0.etape]?.id !== "pause" && (geste.current.appui || Date.now() - geste.current.touche < 5000)) {
        if (!geste.current.dit) { geste.current.dit = true; setAvis("Temps écoulé. La suite arrive dès que vous avez fini."); }
        return;
      }
      geste.current.dit = false;
      const vide = Date.now() - dernierTic.current; if (dernierTic.current && vide > 30 * 60e3 && s0.fin && s0.chrono) { const h = Math.floor(vide / 3600e3), m = Math.round((vide % 3600e3) / 60e3); setQuestion({ titre: "Vous lisiez toujours ?", texte: `L'ordinateur ou cet onglet est resté en veille pendant ${h ? `${h} h ${String(m).padStart(2, "0")}` : `${m} min`}. Ce temps doit-il compter comme de la lecture ?`, oui: "Ne pas le compter", non: "Le compter", faire: () => agir({ t: "absence", ms: vide }) }); }
      dernierTic.current = Date.now();
      agir({ t: "tic", r: rRef.current });
    };
    let w, id;
    try { w = new Worker(URL.createObjectURL(new Blob(["setInterval(()=>postMessage(0),250)"]))); w.onmessage = tic; w.onerror = () => { id = id || setInterval(tic, 250); }; }
    catch { id = setInterval(tic, 250); }
    return () => { w && w.terminate(); clearInterval(id); };
  }, []);

  useEffect(() => { if (s.cloche) sonner(fini ? [523, 659, 784, 1047] : e.id === "pause" ? [784, 523] : [523, 784]); }, [s.cloche]);
  useEffect(() => { reglerNiveau(r.son ? r.volume / 100 : 0); }, [r.son, r.volume]);
  // Une seule fenêtre à la fois : celle qui perd la main devient muette et se verrouille
  const arret = useRef(null), cede = useRef(false), [ailleurs, setAilleurs] = useState(false);
  const essai = !ailleurs && ecoute && !actif;
  useEffect(() => { essaiRef.current = essai ? Date.now() + 120 : 0; }, [essai, r.sons, r.horloge]);
  useEffect(() => taireTic, [s.fin, r.sons, r.son, r.horloge, essai]);
  useEffect(() => { if (!fini) return; setEcoute(false); setAvis((x) => (x.startsWith("Minuteur lancé") ? "" : x)); }, [fini]);
  // Une phase s'achève : la fenêtre « Arrêter » ne parle plus de la bonne étape, et sans enchaînement le son se tait avec le minuteur
  useEffect(() => { arret.current?.close?.(); }, [s.etape]);
  useEffect(() => { if (!s.cloche) return; if (!s.fin) setEcoute(false); if (Date.now() - ecrivait.current < 1000) setAvis("Votre note est enregistrée. Vous pourrez la compléter à l'étape suivante."); }, [s.cloche]);
  // Les ambiances jouent avec le minuteur, ou sans lui dès qu'un son est choisi
  useEffect(() => { jouerSons(audio, sortie, r.son && !ailleurs && (actif || ecoute) ? r.sons : [], (k) => setAvis(`« ${SONS[k].nom} » n'a pas pu se charger. Vérifiez la connexion.`)); }, [actif, ecoute, r.sons, r.son, ailleurs]);
  /* Sons longs : récitation ou fichier personnel */
  const [monSon, setMonSon] = useState(null), choixSon = useRef(null), adresseSon = useRef("");
  const poserSon = (x) => { if (adresseSon.current) URL.revokeObjectURL(adresseSon.current); adresseSon.current = x ? URL.createObjectURL(x.fichier) : ""; setMonSon(x ? { nom: x.nom, src: adresseSon.current } : null); };
  useEffect(() => { relireSon().catch(() => null).then((x) => { if (x) return poserSon(x); if (!rRef.current.sons.includes("perso")) return; setR((q) => ({ ...q, sons: [] })); setAvis("Votre son personnel n'est plus sur cet appareil. Choisissez-le de nouveau dans les sons."); }); }, []);
  const prendreSon = (f) => {
    if (!f) return; if (!/^audio\//.test(f.type) && !/\.(mp3|m4a|ogg|opus|wav|flac|aac)$/i.test(f.name)) return dire("Choisissez un fichier audio.");
    if (f.size > 150e6) return dire("Ce fichier dépasse 150 Mo.");
    const x = { nom: f.name.replace(/\.\w+$/, ""), fichier: f }; poserSon(x); setEcoute(true); setR((q) => ({ ...q, son: true, sons: ["perso"] }));
    garderSon(x).catch(() => dire("Le son marche, mais n'a pas pu être gardé pour la prochaine fois."));
  };
  const [enCours, setEnCours] = useState({ etat: "" }); useEffect(() => suivreFlux(setEnCours), []);
  const flux = !r.son || ailleurs || !(actif || ecoute) ? "" : r.sons.includes("coran") ? recitation(r.sourate, r.recitateur) : r.sons.includes("perso") ? monSon?.src || "" : "";
  useEffect(() => { jouerFlux(flux, r.volume / 100, () => setAvis(rRef.current.sons.includes("coran") ? "La récitation n'a pas pu se charger. Vérifiez la connexion." : "Ce fichier audio ne peut pas être lu ici."), ailleurs); }, [flux, r.volume, ailleurs]);
  const sauver = useRef(null), attente = useRef(0), fragile = useRef(false), aSauverRef = useRef(aSauver); aSauverRef.current = aSauver;
  sauver.current = () => {
    if (cede.current) return;
    if (!fichier.current && !avantVisite.current && aGarder()) fichier.current = `${Date.now()}-${MOI}`; // un même article garde le même numéro dans tous les onglets
    const x = { titre, fiche, etape: s.etape, reste: s.reste, temps: solder(s).temps, debut: s.debut, ecarte: s.ecarte, chrono: s.chrono, marques, position: position.current, aSauver }, v = avantVisite.current;
    // Pendant la visite guidée, la mémoire garde la vraie lecture, jamais l'exemple
    if (v) for (const k in x) x[k] = k in v ? v[k] : v.s[k];
    const ecrit = ecrire({ r, accueil: !accueil, guide: guideVu, retour, article: article.current, fichier: fichier.current, ...x });
    if (!ecrit && !fragile.current) { fragile.current = true; dire("Ce navigateur n'enregistre pas vos notes. Téléchargez votre fiche avant de fermer."); }
  };
  // Dernière écriture quand on quitte la page. Si un autre onglet a pris la main, on reprend son travail sans perdre le nôtre
  useEffect(() => {
    const partir = () => sauver.current();
    const ceder = (qui) => { if (!qui || qui === MOI || cede.current) return; cede.current = true; agir({ t: "stop" }); setEcoute(false); setSonsOuvert(false); setAilleurs(true); taireTic(); audio?.suspend(); };
    const autre = (x) => { if (x.key === `${CLE}-onglet`) ceder(x.newValue); };
    let enCours = false;
    const voirPage = async () => {
      if (document.hidden) return partir();
      let la, o; try { o = localStorage.getItem(`${CLE}-onglet`); la = JSON.parse(localStorage.getItem(CLE)); } catch {}
      if (!o || o === MOI || enCours) return;
      enCours = true; ceder(o);
      if (la?.article !== article.current || la?.titre !== etatRef.current.titre) await archiverRef.current();
      location.reload();
    };
    const fermer = (x) => { if (fragile.current && (aSauverRef.current.fiche || aSauverRef.current.pdf)) x.preventDefault(); };
    document.addEventListener("visibilitychange", voirPage); addEventListener("pagehide", partir); addEventListener("beforeunload", fermer); addEventListener("storage", autre); addEventListener("focus", voirPage); addEventListener("pofima-ici", voirPage);
    return () => { document.removeEventListener("visibilitychange", voirPage); removeEventListener("pagehide", partir); removeEventListener("beforeunload", fermer); removeEventListener("storage", autre); removeEventListener("focus", voirPage); removeEventListener("pofima-ici", voirPage); };
  }, []);
  useEffect(() => sauver.current(), [retour, guideVu, marques, aSauver, accueil, r, titre, fiche, pdf, s.etape, sec, actif, s.chrono]);
  useEffect(() => { document.title = fini ? (aSauver.fiche ? "PDF à télécharger" : "Article terminé") : actif ? (masque ? e.nom : `${mm}:${ss} ${e.nom}`) : NOM; }, [sec, actif, s.etape, aSauver.fiche, masque]);

  // Écran maintenu allumé pendant une phase
  useEffect(() => {
    if (!actif || !navigator.wakeLock) return;
    let v, mort = false;
    const prendre = () => document.visibilityState === "visible" && navigator.wakeLock.request("screen").then((x) => { v = x; if (mort) x.release(); }).catch(() => {});
    prendre(); document.addEventListener("visibilitychange", prendre);
    return () => { mort = true; document.removeEventListener("visibilitychange", prendre); v && v.release(); };
  }, [actif]);

  const dire = (m) => setAvis(m);
  useEffect(() => { if (!avis || (accueil && avis.startsWith("Ce navigateur"))) return; const t = setTimeout(() => setAvis(""), avis === TROP_LOURD ? 20000 : 6000); return () => clearTimeout(t); }, [avis, accueil]);

  const ouvrirPlein = async (bavard) => {
    if (bureau) return bureau.plein(true);
    try { await document.documentElement.requestFullscreen(); }
    catch { if (bavard) dire(/iPhone/.test(navigator.userAgent) ? "Sur iPhone : Partager, puis « Sur l'écran d'accueil » pour l'avoir en grand." : "Le plein écran est bloqué ici. Ouvrez l'application dans votre navigateur."); }
  };
  const basculerPlein = () => bureau ? bureau.plein(!plein) : document.fullscreenElement ? document.exitFullscreen() : ouvrirPlein(true);
  const jouer = () => {
    if (cede.current) return;
    preparerSon();
    if (fini) return;
    if (actif) { setEcoute(false); return agir({ t: "stop" }); }
    if (r.plein && !plein && !mini) ouvrirPlein(true);
    agir({ t: "jouer" });
  };
  // Le site a-t-il été mis à jour depuis l'ouverture de la page ? On regarde au retour sur l'onglet et toutes les vingt minutes
  const [neuve, setNeuve] = useState(""), remise = useRef("");
  useEffect(() => {
    if (bureau || ENCADRE) return; let dernier = 0;
    const voir = async () => {
      if (document.hidden || Date.now() - dernier < 60e3) return; dernier = Date.now();
      try {
        const x = await (await fetch("version.json", { cache: "no-store" })).json(); let deja = {}; try { deja = JSON.parse(sessionStorage.getItem("pofima-maj")) || {}; } catch {}
        // Juste après un rechargement, un serveur peut encore donner l'ancienne page : on ne redemande pas aussitôt
        if (x.v && x.v !== VERSION && x.quand >= DATE_VERSION && x.v !== remise.current && !(deja.v === x.v && Date.now() - deja.t < 5 * 60e3)) setNeuve(x.v);
      } catch {} // hors ligne : rien à dire
    };
    const t = setInterval(voir, 20 * 60e3), d = setTimeout(voir, 4000); document.addEventListener("visibilitychange", voir); addEventListener("focus", voir);
    return () => { clearInterval(t); clearTimeout(d); document.removeEventListener("visibilitychange", voir); removeEventListener("focus", voir); };
  }, []);
  const mettreAJour = () => { try { sessionStorage.setItem("pofima-maj", JSON.stringify({ v: neuve, t: Date.now() })); } catch {} sauver.current(); location.reload(); };
  const basculerTemps = () => { regler("tempsCache")(!r.tempsCache); dire(r.tempsCache ? "" : "Temps masqué, le minuteur continue. Cliquez au même endroit pour le revoir."); };
  const basculer = () => {
    if (fini) return;
    const depasse = s.chrono && s.reste <= 0;
    agir({ t: "bascule", r });
    dire(!s.chrono ? "Chrono : le temps monte, sans limite. « Étape suivante » passe à la suite." : depasse ? "Pomodoro : durée prévue dépassée, le décompte repart au début de la phase." : "Pomodoro : le décompte reprend là où vous en êtes.");
  };
  const terminer = () => { preparerSon(); agir({ t: "terminer", r }); };
  const vider = () => { poserMarques([]); passe.current = []; refait.current = []; position.current = null; setChoisie(null); setRelire(false); };
  const oublierDemandes = () => { demande.current++; recherche.current++; setCharge(false); setCherche(false); };
  const recommencer = (garderFichier) => { setLien(""); setEcoute(false); oublierDemandes(); article.current = ""; fichier.current = ""; agir({ t: "zero", r }); setTitre(""); setFiche(VIDE); setNotes(false); setEnregistre(""); vider(); setPdf(null); setASauver({ fiche: false, pdf: false }); if (garderFichier !== true) oublierPdf().catch(() => {}); };
  /* Mes lectures : un article quitté est rangé, jamais effacé */
  const [lectures, setLectures] = useState([]), listeLectures = useRef(null), archiverRef = useRef(null);
  const relister = () => lister().then(setLectures).catch(() => {});
  // Historique des articles téléchargés : dans ce navigateur seulement
  const [traces, setTraces] = useState([]), [volet, setVolet] = useState("lectures");
  const relireTraces = () => lireTraces().then(setTraces).catch(() => {});
  const voirLectures = (v) => { setVolet(v); relister(); relireTraces(); listeLectures.current.showModal(); };
  useEffect(() => { relister(); relireTraces(); }, []);
  const tracer = () => (exemple.current ? null : { lecture: fichier.current ||= `${Date.now()}-${MOI}`, article: article.current, titre: titre.trim() || pdf?.nom.replace(/\.pdf$/i, "") || "Sans titre", auteurs: fiche.auteurs.trim(), annee: fiche.annee, source: fiche.source.trim(), doi: fiche.doi.trim(), etat, note: fiche.note, marques: marques.length, temps: PHASES.reduce((n, p) => n + (solder(s).temps[p.id] || 0), 0) });
  const aGarder = () => !exemple.current && (pdf || marques.length > 0 || titre.trim() || fiche.note > 0 || [...SECTIONS.map((q) => q.cle), "idee", "mots", "doi", "auteurs", "source", "annee"].some((k) => String(fiche[k] || "").trim()));
  const archiver = archiverRef.current = async () => {
    if (!aGarder()) return true;
    const id = fichier.current ||= `${Date.now()}-${MOI}`;
    try {
      await ranger({ id, quand: Date.now(), titre: titre.trim() || pdf?.nom.replace(/\.pdf$/i, "") || "Sans titre", vraiTitre: titre, fiche, marques, etape: s.etape, reste: s.reste, temps: solder(s).temps, debut: s.debut, ecarte: s.ecarte, chrono: s.chrono, position: position.current, aSauver, article: article.current, pdf: !!pdf || !!lectures.find((l) => l.id === id)?.pdf }, pdf && { nom: pdf.nom, octets: pdf.octets });
      relister(); return true;
    } catch (x) { console.warn(x); return false; }
  };
  // Range l'article en cours puis passe à la suite. Si le rangement échoue, rien n'est effacé sans accord.
  const quitter = async (faire, message = "Lecture rangée dans « Mes lectures ».") => {
    const avait = aGarder();
    if (await archiver()) { faire(); if (avait) dire(message); }
    else setQuestion({ titre: "Impossible de garder cette lecture", texte: "L'appareil manque de place ou bloque l'enregistrement. Vos notes seront effacées si vous continuez.", oui: "Effacer et continuer", faire });
  };
  const suivant = () => {
    const reste = [aSauver.fiche && "la fiche", pdf && marques.length > 0 && aSauver.pdf && "l'article annoté"].filter(Boolean);
    if (!reste.length) return quitter(recommencer);
    setQuestion({ titre: "Passer à l'article suivant ?", texte: `Vous n'avez pas téléchargé ${reste.join(" ni ")}. Rien n'est perdu : tout sera rangé dans « Mes lectures ».`, oui: "Continuer", faire: () => quitter(recommencer) });
  };
  const rouvrir = (x) => {
    listeLectures.current?.close();
    // Déjà ouverte : ce qui est à l'écran est plus récent que la copie rangée, on n'y touche pas
    if (x.id === fichier.current && aGarder()) {
      if (!pdf && x.pdf) return sortirPdf(x.id).catch(() => null).then((f) => { if (!f) return dire("Ajoutez de nouveau le PDF pour revoir l'article."); conserver(f); afficher(f, false); });
      return dire("Cette lecture est déjà ouverte.");
    }
    quitter(async () => {
      const f = x.pdf ? await sortirPdf(x.id).catch(() => null) : null;
      recommencer(!!f); fichier.current = x.id; article.current = x.article || "";
      agir({ t: "remettre", s: { cloche: 0, depuis: 0, etape: x.etape, reste: x.reste, temps: { ...NEUF, ...x.temps }, debut: x.debut, ecarte: x.ecarte, chrono: x.chrono } });
      setTitre(x.vraiTitre); setFiche({ ...VIDE, ...x.fiche }); poserMarques(x.marques.flatMap(marqueSaine)); position.current = x.position; setASauver(x.aSauver);
      if (f) { conserver(f); afficher(f, false); }
      dire(f || !x.pdf ? "Lecture retrouvée, là où vous l'aviez laissée." : "Notes retrouvées. Ajoutez de nouveau le PDF pour revoir l'article.");
    }, "");
  };
  // Trop lourd pour être gardé : on efface aussi l'ancien, sinon il reviendrait sous les notes de celui-ci
  const conserver = (x) => garderPdf(x).then(() => true, () => { fragile.current = true; return oublierPdf().catch(() => {}).then(() => false); });
  const afficher = (x, neuf, avant) => (chargement.current = ouvrirPdf(x, neuf, avant));
  // « avant » efface l'ancien article, seulement une fois le nouveau lu sans erreur
  const ouvrirPdf = async ({ nom, octets }, neuf, avant) => {
    const n = ++demande.current; setCharge(true);
    try {
      const m = await chargerMoteur(), doc = await m.ouvrir(octets);
      if (n !== demande.current) return doc.loadingTask?.destroy?.();
      avant?.(); article.current = `${nom}|${octets.length}`;
      setPdf({ doc, nom, octets, moteur: m }); setGrand(false); setNotes(false);
      if (!neuf) return;
      navigator.storage?.persist?.().catch(() => {});
      const garde = conserver({ nom, octets });
      const ref = await m.reference(doc).catch(() => ({})); if (n !== demande.current) return;
      setTitre((t) => t.trim() || ref.titre || ""); setFiche((f) => ({ ...f, doi: f.doi || ref.doi || "", auteurs: f.auteurs || ref.auteurs || "" }));
      // Lire sans avoir lancé le minuteur laissait le temps de lecture à zéro et le son muet
      const t = sRef.current, tourne = !!t.fin || [0, 2, 4].includes(t.etape); if (!t.fin && [0, 2, 4].includes(t.etape)) { preparerSon(); agir({ t: "jouer" }); }
      if (!(await garde)) return n === demande.current && dire(TROP_LOURD);
      dire(`${tourne ? "Minuteur lancé. " : "Article ouvert, prêt pour la suite. "}${ref.doi ? "DOI repéré : « Trouver la référence » complète la fiche." : "Sélectionnez une phrase pour la marquer."}`);
    } catch (x) { if (n === demande.current) dire(/password/i.test(x?.name) ? "Ce PDF est protégé par un mot de passe. Retirez-le, puis réessayez." : x?.message === "moteur" ? "Le lecteur n'a pas pu se charger. Vérifiez la connexion, puis réessayez." : "Ce fichier n'a pas pu être lu. Est-ce bien un PDF ?"); }
    finally { if (n === demande.current) setCharge(false); }
  };
  const ouvrirFichier = async (f) => {
    if (!f) return;
    if (f.type !== "application/pdf" && !/\.pdf$/i.test(f.name)) return dire("Choisissez un fichier PDF.");
    choixArticle.current?.close();
    demande.current++; setCharge(false); // le fichier choisi passe avant un téléchargement en cours
    const octets = new Uint8Array(await f.arrayBuffer()); recevoirRef.current({ nom: f.name, octets });
  };
  const recevoirRef = useRef(null), recevoir = (x) => {
    if (guide) { enAttente.current = x; return; } // ouvert à la fin de la visite
    const cle = `${x.nom}|${x.octets.length}`, deja = !x.neuf && lectures.find((l) => l.article === cle && l.id !== fichier.current && (l.marques.length || l.aSauver?.fiche));
    if (pdf && article.current === cle) return dire("Cet article est déjà ouvert.");
    if (deja) return setQuestion({ titre: "Vous avez déjà commencé cet article", texte: `Vos marques et vos notes sont dans « Mes lectures ». Les reprendre ?`, oui: "Reprendre", faire: () => rouvrir(deja), autre: { nom: "Repartir à neuf", faire: () => recevoirRef.current({ ...x, neuf: true }) } });
    const n = marques.length, poser = () => afficher(x, true, () => { vider(); fichier.current = ""; agir({ t: "zero", r }); recherche.current++; setCherche(false); setTitre(""); setFiche(VIDE); setEnregistre(""); setASauver({ fiche: false, pdf: false }); });
    const faire = () => quitter(poser, "L'article précédent est rangé dans « Mes lectures ».");
    if (!pdf) {
      // Le PDF n'avait pas pu être gardé : s'il revient, il retrouve ses marques
      if (!n || article.current === `${x.nom}|${x.octets.length}`) return afficher(x, true);
      return setQuestion({ titre: "Est-ce un autre article ?", texte: "Vos marques viennent d'un autre fichier. Elles seront rangées avec vos notes dans « Mes lectures ».", oui: "Ouvrir", faire });
    }
    const ecrits = fiche.note > 0 || [...SECTIONS.map((q) => q.cle), "idee", "mots"].some((k) => fiche[k].trim());
    if (!n && !ecrits) return faire();
    setQuestion({ titre: "Ouvrir ce nouvel article ?", texte: "L'article en cours, ses marques et vos notes seront rangés dans « Mes lectures ». Vous pourrez les reprendre.", oui: "Ouvrir", faire });
  };
  recevoirRef.current = recevoir;
  // Un lien ou un DOI : le site (ou le programme Windows) va chercher le PDF en accès libre
  const [lien, setLien] = useState(""), choixArticle = useRef(null);
  const ouvrirLien = (ev) => {
    ev?.preventDefault(); const t = lien.trim();
    if (!LIEN.test(t)) return dire("Collez l'adresse de l'article ou son DOI.");
    retenirLien(t);
    choixArticle.current?.close(); return recuperer(t);
  };
  // Va chercher l'article ; s'il n'est pas accessible, demande le PDF à l'utilisateur
  const recuperer = async (t) => {
    const n = ++demande.current; setCharge(true);
    try {
      let x;
      if (bureau) { x = await bureau.article(t); if (x.code) throw x; }
      else if (ENCADRE) throw { code: "apercu" };
      else {
        const arret = new AbortController(), delai = setTimeout(() => arret.abort(), 60000);
        const r = await fetch("/api/article", { signal: arret.signal, method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lien: t }) }).finally(() => clearTimeout(delai));
        if (!(r.headers.get("content-type") || "").includes("pdf")) throw await r.json().catch(() => ({}));
        x = { octets: new Uint8Array(await r.arrayBuffer()), nom: decodeURIComponent(r.headers.get("x-nom") || "article.pdf") };
      }
      if (n !== demande.current) return; // un autre article a été ouvert entre-temps
      setLien(""); setCharge(false); recevoirRef.current({ nom: x.nom, octets: new Uint8Array(x.octets) });
    } catch (x) {
      if (n !== demande.current) return;
      setCharge(false); if (confirmer.current?.open) return dire("L'article n'a pas pu être récupéré. Ajoutez le PDF vous-même.");
      const d = extraireDoi(t), page = /^https?:/i.test(t) ? t : d ? `https://doi.org/${d}` : null;
      const pourquoi = { trop: "Trop de demandes depuis votre réseau. Attendez quelques minutes.", payant: "L'éditeur demande un abonnement ou bloque la lecture automatique.", lourd: "Ce PDF dépasse 60 Mo.", apercu: "Cet aperçu ne peut pas aller chercher un article en ligne. Le site, lui, le fera.", reseau: "Pas de réponse. Vérifiez votre connexion." }[x instanceof TypeError || x?.name === "AbortError" ? "reseau" : x?.code] || "Je n'ai pas trouvé de PDF en accès libre.";
      setQuestion({ titre: "Ajoutez le PDF vous-même", texte: `${pourquoi} ${page ? "Ouvrez sa page, téléchargez" : "Téléchargez"} le PDF avec votre accès, puis ajoutez-le ici.`, lien: page, ajouter: true });
    }
  };
  const ouvrirRef = useRef(null); ouvrirRef.current = ouvrirFichier;
  useEffect(() => { relirePdf().then((x) => { if (x && (!garde.article || garde.article === `${x.nom}|${x.octets.length}`)) return afficher(x, false); if (garde.article && garde.accueil && garde.guide) dire("Vos notes sont là. Ajoutez de nouveau le PDF pour revoir l'article."); }).catch(() => {});
    if (garde.accueil && garde.guide && (garde.marques.length || garde.titre)) dire(garde.etape === FIN && (garde.aSauver.fiche || garde.aSauver.pdf) ? "Votre lecture vous attend. Pensez à télécharger vos PDF." : "Lecture retrouvée. Le minuteur est en pause."); }, []);
  useEffect(() => {
    const porte = (e) => [...(e.dataTransfer?.types || [])].includes("Files"); let t;
    const dessus = (e) => { if (!porte(e)) return; e.preventDefault(); setSurvol(true); clearTimeout(t); t = setTimeout(() => setSurvol(false), 250); };
    const lache = (e) => { if (!porte(e)) return; e.preventDefault(); setSurvol(false); ouvrirRef.current(e.dataTransfer.files[0]); };
    addEventListener("dragover", dessus); addEventListener("drop", lache); return () => { removeEventListener("dragover", dessus); removeEventListener("drop", lache); };
  }, []);
  /* Visite guidée : sur l'article ouvert, ou sur un article d'exemple effacé à la fin */
  const attendre = (sel, ms = 9000) => new Promise((ok) => { const t = Date.now(), f = () => (document.querySelector(sel) || Date.now() - t > ms ? setTimeout(ok, 250) : setTimeout(f, 80)); f(); });
  const etatRef = useRef(null); etatRef.current = { titre, fiche, marques, aSauver, grand, cote, onglet };
  const montrerExemple = async () => {
    await chargement.current; if (!guideRef.current) return;
    avantVisite.current ||= { ...etatRef.current, s: sRef.current, position: position.current };
    if (lectureRef.current) return;
    if (!pdfRef.current) {
      const m = await chargerMoteur().catch(() => null); if (!m || !guideRef.current) return;
      const octets = m.exemple(), doc = await m.ouvrir(octets); if (!guideRef.current) return doc.loadingTask?.destroy?.();
      exemple.current = true; vider(); setFiche(VIDE); setPdf({ doc, nom: "exemple.pdf", octets, moteur: m }); setTitre("Lire en trois passes : un article d'exemple");
    }
    const i = sRef.current.etape; if (i === FIN || i === 1 || i === 3) agir({ t: "aller", i: Math.min(i === FIN ? i : i + 1, FIN - 1), r: rRef.current });
    setGrand(false); setNotes(false); await attendre(".page[data-prete]");
  };
  const selectionner = async () => {
    await montrerExemple(); if (!guideRef.current) return;
    document.querySelector(".defile")?.scrollTo({ top: 0 }); await attendre(".page[data-page='1'][data-prete]"); if (!guideRef.current) return;
    const l = [...document.querySelectorAll(".page[data-page='1'] .textLayer span")].filter((x) => x.textContent.trim().length > 25), a = l[Math.min(1, l.length - 1)]; if (!a) return;
    const p = document.createRange(), b = l[Math.min(l.indexOf(a) + 1, l.length - 1)]; p.setStart(a.firstChild, 0); p.setEnd(b.firstChild, b.textContent.length); const q = getSelection(); q.removeAllRanges(); q.addRange(p); await attendre(".menu", 1500);
  };
  const petit = innerWidth <= 900;
  const visite = [
    { titre: "On fait le tour ?", texte: "En une minute, je vous montre comment lire un article, le marquer et repartir avec votre fiche." },
    { cible: ".compact", titre: "Votre minuteur", texte: "Le temps de la phase en cours. Il vous met la pression ? Cliquez dessus pour le masquer, et de nouveau pour le revoir. Le bouton coloré démarre ou suspend." + (matchMedia("(pointer:coarse)").matches ? "" : " La barre Espace fait pareil."), avant: montrerExemple },
    { cible: ".rond.clair", titre: "Fini plus tôt ?", texte: "Passez à l'étape suivante sans attendre la fin du temps. Le temps réellement passé est gardé dans le bilan.", avant: montrerExemple },
    { cible: innerWidth > 640 ? ".bouton-arret" : "nav [aria-label='Réglages']", titre: "Arrêter quand vous voulez", texte: `${innerWidth > 640 ? "Ce bouton permet" : "Dans les réglages, « Arrêter ou recommencer » permet"} d'ajouter 5 minutes, de refaire l'étape ou de quitter l'article. Rien n'est perdu : tout va dans « Mes lectures ».`, avant: montrerExemple },
    { cible: ".recherche", titre: "Chercher un mot", texte: "Tapez un mot : PoFiMa le montre dans l'article. Entrée passe au résultat suivant.", avant: montrerExemple },
    { cible: ".menu", titre: "Sélectionnez une phrase", texte: "Ce menu paraît. Envoyez le passage dans la bonne partie de la fiche, surlignez-le, ajoutez une note ou un marqueur.", avant: selectionner, apres: () => getSelection().removeAllRanges() },
    { cible: ".epingler", titre: "Cinq marqueurs", texte: "Passage clé, garde-fou, à éclaircir, à citer, à suivre. Choisissez-en un, cliquez sur la page. Mal placé ? Faites-le glisser au bon endroit.", avant: montrerExemple },
    { cible: ".outils [aria-label='Marquer une zone']", titre: "Figures et pages scannées", texte: "Quand il n'y a pas de texte à sélectionner, tracez un rectangle autour de ce qui compte.", avant: montrerExemple },
    { cible: "aside", titre: "Marques et fiche", texte: "Tout ce que vous marquez se retrouve ici, avec sa page. L'onglet « Fiche » se remplit au fil de la lecture.", avant: async () => { await montrerExemple(); if (!guideRef.current) return; setCote(true); setOnglet("marques"); }, apres: () => petit && setCote(false) },
    { cible: ".bouton-conseils", titre: "Une ampoule pour bien lire", texte: "Que regarder dans cette phase, dans quel ordre, et comment savoir que c'est réussi.", avant: montrerExemple },
    ...(innerWidth <= 640 ? [] : [{ cible: "[aria-label='Mode chrono (R)']", titre: "Le mode chrono", texte: "Le temps monte au lieu de descendre, sans limite. Pratique pour savoir combien une phase vous prend vraiment.", avant: montrerExemple }]),
    { cible: ".bouton-sons", titre: "Des sons pour se concentrer", texte: "Pluie, oiseaux, vagues, Coran, tic-tac, ou votre propre fichier audio. Écoutez, puis gardez celui qui vous aide.", avant: montrerExemple },
    { cible: "nav [aria-label='Réglages']", titre: "Vos réglages", texte: "Durées, plein écran, votre nom pour les fiches, et l'historique de vos lectures. Vous pourrez aussi y relancer cette visite.", avant: montrerExemple },
    { cible: "footer", titre: "Survoler, lire, critiquer", texte: "Votre parcours, avec une pause entre chaque phase. Cliquez sur une étape pour y aller directement.", avant: montrerExemple },
    { cible: ".s-pdf", titre: "Repartez avec deux PDF", texte: "Ici, à tout moment : la fiche de lecture et l'article annoté. Chaque article téléchargé laisse une trace dans votre historique, gardé dans ce navigateur seulement. À vous de jouer !", avant: montrerExemple },
  ];
  const finGuide = () => {
    setGuide(false); setGuideVu(true); getSelection().removeAllRanges(); guideRef.current = false;
    const v = avantVisite.current, x = enAttente.current; avantVisite.current = enAttente.current = null;
    if (v) {
      if (v.s.etape !== s.etape) agir({ t: "remettre", s: v.s });
      setCote(v.cote); setOnglet(v.onglet); setGrand(v.grand); position.current = v.position;
      if (exemple.current) { exemple.current = false; vider(); position.current = v.position; setPdf(null); setTitre(v.titre); setFiche(v.fiche); poserMarques(v.marques); setASauver(v.aSauver); }
      else if (v.position) { const [n, part] = v.position, p = document.querySelector(`.page[data-page="${n}"]`); if (p) document.querySelector(".defile").scrollTo({ top: p.offsetTop + p.offsetHeight * part - 14 }); }
    }
    if (x) setTimeout(() => recevoirRef.current(x), 50);
  };
  const voir = (m) => { if (fini) setRelire(true); setGrand(false); setChoisie(m.id); setOnglet("marques"); setTimeout(() => setCible({ page: m.page, y: m.rects[0]?.[4] ?? m.point[1] }), lecture ? 0 : 500); };
  const choisir = (id, montrer) => { setChoisie(id); if (id && montrer) { setOnglet("marques"); setCote(true); } };
  const etat = fiche.etat || (s.ecarte ? "Écarté" : "Lu");
  const changerTitre = (t) => { setTitre(t); setASauver((a) => (a.fiche ? a : { ...a, fiche: true })); setPris((x) => ({ ...x, fiche: null })); };
  const noter = (cle, v) => { setFiche((f) => ({ ...f, [cle]: v })); setEnregistre(""); setASauver((a) => (a.fiche ? a : { ...a, fiche: true })); };
  const chercher = async (colle) => {
    const doi = colle || extraireDoi(fiche.doi), adresse = fiche.doi.trim();
    if (!pdf && (doi || LIEN.test(adresse))) retenirLien(colle || adresse);
    if (!doi && !pdf && LIEN.test(adresse)) return recuperer(adresse);
    if (!doi && titre.trim().length < 12) { dire("Collez un DOI ou écrivez le titre, puis cliquez : je retrouve le reste."); return document.getElementById(titre.trim() ? "note-titre" : "note-doi")?.focus(); }
    const n = ++recherche.current, avant = demande.current, libre = () => !pdfRef.current && avant === demande.current; setCherche(true);
    try {
      const { titre: t, doi: d, ...m } = doi ? await chercherDoi(doi) : await chercherTitre(titre);
      if (n !== recherche.current) return;
      if (t) setTitre(t);
      // Ce que Crossref ne connaît pas ne doit pas effacer ce qui est déjà écrit
      setFiche((f) => ({ ...f, ...Object.fromEntries(Object.entries(m).filter(([, x]) => x)), doi: `https://doi.org/${d || doi}` })); setASauver((a) => ({ ...a, fiche: true })); dire(!libre() ? "Référence trouvée. Vérifiez-la d'un coup d'œil." : "Référence trouvée. Je cherche l'article…");
      if (libre()) recuperer(`https://doi.org/${d || doi}`);
    } catch (x) {
      if (n !== recherche.current) return;
      if (doi && libre()) recuperer(`https://doi.org/${doi}`); // l'article peut exister même si la référence manque
      dire(x.message === "absent" ? "Ce DOI n'est pas dans Crossref. Remplissez à la main." : x.message === "titre" ? "Aucune référence sûre pour ce titre. Essayez avec le DOI." : ENCADRE ? "La recherche en ligne est coupée dans cet aperçu. Elle marchera sur le site." : "Pas de réponse de Crossref. Vérifiez la connexion."); }
    setCherche(false);
  };
  useEffect(() => { if (ENCADRE) window.claude?.use?.("downloads").then((x) => { depot.current = x; }).catch(() => {}); }, []);
  const manque = [["note-titre", "titre", titre], ["note-auteurs", "auteurs", fiche.auteurs], ["note-source", "revue", fiche.source], ["note-annee", "année", fiche.annee]].filter((x) => !x[2].trim());
  const livrer = async (nom, octets, quoi, trace) => {
    try {
      if (bureau) { dire(`Enregistré : ${await bureau.enregistrer(nom, octets)}`); setEnregistre(nom); }
      else {
        const blob = new Blob([octets], { type: "application/pdf" }), f = new File([blob], nom, { type: "application/pdf" });
        if (ENCADRE) {
          if (!depot.current) return dire("L'aperçu ne permet pas de télécharger ici. Utilisez le programme ou le site.");
          await depot.current.save({ filename: nom, data: blob });
        } else {
          const enregistrer = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); };
          // Un PDF long à préparer fait expirer le droit de partager : on télécharge alors normalement
          if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }).catch((x) => { if (x?.name !== "NotAllowedError") throw x; enregistrer(); });
          else enregistrer();
        }
        dire("PDF téléchargé.");
      }
      if (trace) noterTrace(trace, quoi).then(relireTraces, () => dire("PDF téléchargé. Ce navigateur empêche de garder l'historique."));
      setASauver((a) => ({ ...a, [quoi]: false })); setPris((x) => (quoi === "fiche" ? { ...x, fiche, m1: marques } : { ...x, pdf: true, m2: marques }));
      const n = { ...retour, n: (retour.n || 0) + 1 }; setRetour(n);
      if (!n.fini && n.n >= (n.seuil || 3)) setTimeout(() => { if (!document.querySelector("dialog[open], .guide, .accueil")) setAvisOuvert(true); }, 1200);
    } catch (x) { if (x?.name === "AbortError" || x?.code === "declined") return; dire("Le PDF n'a pas été enregistré. Réessayez."); }
  };
  const enregistrer = async () => {
    const images = {}, trace = tracer();
    if (pdf) for (const m of marques) if (!m.texte && m.rects.length) images[m.id] = await pdf.moteur.decouper(pdf.doc, m.rects[0]).catch(() => null);
    return livrer(nommer("Fiche de lecture", titre), creerPdf({ images, titre, fiche, etat, temps: s.temps, debut: s.debut, lecteur: r.lecteur, prevu: r, phases: PHASES, sections: SECTIONS, marques: ordonner(marques), marqueurs: MARQUEURS }), "fiche", trace);
  };
  const enregistrerAnnote = async () => {
    setCharge(true); const trace = tracer(); let octets;
    try { octets = await pdf.moteur.annoter(pdf.octets, ordonner(marques), { titre, sections: SECTIONS, lien: SITE, annexe: (x) => creerNotes({ marques: ordonner(marques), sections: SECTIONS, ...x }) }); }
    catch (x) { console.warn(x); setCharge(false); return dire("Ce PDF est verrouillé contre les modifications. La fiche, elle, reste disponible."); }
    setCharge(false); await livrer(nommer("Article annoté", titre || pdf.nom.replace(/\.pdf$/i, "")), octets, "pdf", trace);
  };
  const ouvrirMini = async () => {
    if (mini) return mini.close();
    try {
      const w = bureau ? window.open("about:blank", "mini") : await window.documentPictureInPicture.requestWindow({ width: 360, height: 150 });
      if (bureau) w.document.title = NOM;
      document.querySelectorAll("style, link[rel=stylesheet]").forEach((x) => w.document.head.append(x.cloneNode(true)));
      w.addEventListener("pagehide", () => setMini(null)); setMini(w);
      if (bureau) return bureau.cacher();
      if (document.fullscreenElement) document.exitFullscreen();
    } catch { dire("La mini-fenêtre demande Chrome ou Edge, avec le fichier ouvert dans le navigateur."); }
  };

  useEffect(() => {
    if (bureau) return bureau.surPlein(setPlein);
    const f = () => setPlein(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  // Écouteur unique : le réenregistrer à chaque rendu faisait perdre des appuis
  useEffect(() => { const f = (ev) => clavier.current(ev); addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  useEffect(() => {
    clavier.current = (ev) => {
      if (accueil || guide || avisOuvert || choixArticle.current?.open) return;
      if (document.querySelector("dialog[open]") || (Date.now() - geste.current.touche < 1500 && !/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName))) return; // une phrase en cours ne doit pas devenir des raccourcis
      if (ev.key === "Escape" && conseils) return setConseils(false);
      if (cede.current) return;
      // On écrivait quand la phase s'est terminée : la suite de la phrase ne doit pas devenir des raccourcis
      if (Date.now() - ecrivait.current < 8000 && /BODY|HTML/.test(ev.target.tagName) && ev.key !== "Escape") { ecrivait.current = Date.now(); return ev.preventDefault(); }
      if (ev.key === "Escape" && sonsOuvert) return setSonsOuvert(false);
      if (ev.key === "Escape" && notes && !fini) { document.activeElement?.blur(); setTimeout(() => document.querySelector(".bouton-noter")?.focus(), 60); return setNotes(false); }
      if (ev.ctrlKey || ev.metaKey || ev.altKey || /INPUT|BUTTON|TEXTAREA|SELECT|SUMMARY/.test(ev.target.tagName) && (ev.target.tagName !== "BUTTON" || ev.key === " ")) return;
      if (ev.key === " ") ev.preventDefault();
      if (ev.repeat) return; // une touche maintenue ne compte qu'une fois
      if (ev.key === " ") jouer();
      if (ev.key.toLowerCase() === "f") basculerPlein();
      if (ev.key.toLowerCase() === "r") basculer();
      if (ev.key.toLowerCase() === "n" && !fini && e.id !== "pause") { ev.preventDefault(); if (lecture) { setCote(true); setOnglet("fiche"); } else setNotes(true); }
      if (ev.key.toLowerCase() === "t" && !fini) terminer();
      if (lecture || ev.target.closest?.(".panneau-sons, [role=radiogroup]")) return; // les flèches tournent les pages
      if (ev.key === "Escape" && bureau && plein) bureau.plein(false);
      if (ev.key === "ArrowRight" && !fini) agir({ t: "aller", i: s.etape + 1, r });
      if (ev.key === "ArrowLeft" && s.etape > 0) agir({ t: "aller", i: s.etape - 1, r });
    };
  });
  // Programme Windows : icône près de l'horloge, pause qui passe devant, commandes à distance
  const ordres = useRef({}); ordres.current = { jouer, mini: ouvrirMini, veille: () => { setEcoute(false); if (actif) agir({ t: "stop" }); } };
  useEffect(() => bureau?.surOrdre((o) => ordres.current[o]?.()), []);
  useEffect(() => { bureau?.etat({ actif, fini, nom: e.nom, reste: fini ? "" : `${mm}:${ss}`, pause: e.id === "pause", titre }); }, [actif, s.etape, sec, titre]);
  useEffect(() => { if (s.cloche) bureau?.etape({ pause: e.id === "pause", fini, plein: r.pausePlein }); }, [s.cloche]);
  // En plein écran, les commandes s'effacent quand on lit
  useEffect(() => {
    if (!plein || !actif || notes || lecture) return setCalme(false);
    let t; const b = () => { setCalme(false); clearTimeout(t); t = setTimeout(() => setCalme(true), 3500); };
    b(); addEventListener("pointermove", b); addEventListener("keydown", b);
    return () => { clearTimeout(t); removeEventListener("pointermove", b); removeEventListener("keydown", b); };
  }, [plein, actif, notes, lecture]);

  const regler = (cle) => (v) => { const n = { ...r, [cle]: v }; agir({ t: "regler", avant: r, r: n }); setR(n); };
  const avant = useRef(fond), courant = useRef(fond);
  if (courant.current !== fond) { avant.current = courant.current; courant.current = fond; }
  const sablier = chrono ? { avance: (sec % 60) / 60, tour: Math.floor(sec / 60) } : { avance, tour: 0 }; // en chrono, il se retourne chaque minute
  const passer = e.id === "pause" ? "Passer la pause" : s.etape === FIN - 1 ? "Terminer l'article" : "Étape suivante";
  const action = actif ? "Suspendre" : avance > 0 ? "Reprendre" : "Commencer";

  // Le minuteur redessine l'application quatre fois par seconde. Le lecteur, lui, ne change qu'avec l'article et les marques :
  // le redessiner sans cesse interrompait la sélection de texte.
  const lecteur = useMemo(() => lecture && <Lecture key={pdf.nom + pdf.octets.length} doc={pdf.doc} moteurPdf={pdf.moteur} phase={fini ? "p3" : e.id} sections={SECTIONS} positionInitiale={position.current}
    surPosition={(p) => { position.current = p; clearTimeout(attente.current); attente.current = setTimeout(() => sauver.current(), 500); }}
    {...{ marques, setMarques, choisie, choisir, cible, dire, annuler, refaire }} peutAnnuler={passe.current.length > 0}
    panneau={<button aria-pressed={cote} aria-label="Marques et fiche" title="Marques et fiche" onClick={() => setCote(!cote)}><Trace d={T.panneau} /></button>} />, [lecture, pdf, e.id, marques, choisie, cible, cote]);
  const contenuCote = useMemo(() => lecture && (onglet === "marques" ? <Marques {...{ marques, setMarques, choisie, choisir, voir }} sections={SECTIONS} />
    : <Notes phase={null} ouvert {...{ fiche, noter, titre, setTitre: changerTitre, chercher, cherche: cherche || charge, marques, voir }} />), [lecture, pdf, fini, onglet, marques, choisie, fiche, titre, cherche, charge]);

  if (accueil) return <Accueil {...{ Article, r, regler, Compteur, fermer: finAccueil }} />;

  return (
    <div className={`app ${e.id} ${decor ? `d-${decor.id}` : ""} ${calme ? "calme" : ""} ${lecture ? "lecture" : ""}`} style={{ background: avant.current, "--sombre": sombre }}
      onClick={(x) => { if (x.detail > 0) x.target.closest("button")?.blur(); }}>
      <div className="balayage" key={s.etape} style={{ background: fond }} />
      {decor && <Decor key={decor.id} id={decor.id} avance={avance} />}

      <header>
        {lecture && <span className="logo-tete" title={SIGNATURE}><Logo /></span>}
        {lecture && <div className="compact">
          {fini ? <button className="second" onClick={() => setRelire(false)}>Revenir à la fiche</button> : <>
            <Sablier key={sablier.tour} avance={sablier.avance} coule={actif} />
            <button className="compact-temps" title={masque ? "Afficher le temps" : "Masquer le temps"} onClick={basculerTemps}><span>{e.nom}{chrono && ", chrono"}</span>{masque ? <em>Temps masqué</em> : <strong role="timer" aria-label={`${mm} minutes ${ss} secondes`}>{mm}:{ss}</strong>}</button>
            <button className="rond" aria-label={action} title={`${action} (Espace)`} onClick={jouer}><Trace d={actif ? T.pause : T.jouer} t={22} /></button>
            <button className="rond clair" aria-label={passer} title={`${passer} (T)`} onClick={terminer}><Trace d={T.passer} t={22} /><span>{passer}</span></button>
            <button className="rond clair bouton-arret" aria-label="Arrêter ou recommencer" title="Arrêter, recommencer ou quitter l'article" onClick={() => arret.current.showModal()}><Trace d={T.arreter} t={20} /><span>Arrêter</span></button></>}
        </div>}
        <textarea ref={champTitre} rows="1" className={titre.length > 130 ? "tres-long" : titre.length > 65 ? "long" : ""} spellCheck={false} autoComplete="off" value={titre} onChange={(x) => changerTitre(x.target.value.replace(/\s*\n\s*/g, " "))} onKeyDown={(x) => { if (x.key === "Enter") { x.preventDefault(); x.target.blur(); } }} placeholder="Titre de l'article à lire" aria-label="Titre de l'article" maxLength={400} />
        <nav className="efface">
          {pdf && !fini && e.id !== "pause" && <button className="ico" aria-label={lecture ? "Grand minuteur" : "Revenir à l'article"} title={lecture ? "Grand minuteur" : "Revenir à l'article"} onClick={() => setGrand(lecture)}><Trace d={lecture ? T.grand : T.livre} t={22} /></button>}
          {decor && <button className="ico" aria-label="Changer l'ambiance de la pause" title={`Ambiance : ${decor.nom}. Cliquez pour changer`} onClick={() => { const k = s.etape === 1 ? 0 : 1, d = [...(r.decors || [0, 1])]; d[k] = (d[k] + 1) % DECORS.length; regler("decors")(d); }}><Trace d={T.ambiance} t={22} /></button>}
          {!fini && e.id !== "pause" && <button className="ico bouton-conseils" aria-label="Conseils de lecture" title="Comment bien lire cette partie" aria-expanded={conseils} onClick={(x) => { declencheur.current = x.detail ? null : x.currentTarget; setSonsOuvert(false); setConseils(!conseils); }}><Trace d={T.ampoule} t={22} /></button>}
          <button className="ico bouton-sons" aria-label="Sons" title="Sons et ambiances" aria-expanded={sonsOuvert} onClick={(x) => { declencheur.current = x.detail ? null : x.currentTarget; preparerSon(); setConseils(false); setSonsOuvert(!sonsOuvert); }}><Icone d={r.son && r.sons.length ? I.son : I.muet} /></button>
          {!fini && <button className="ico" aria-pressed={chrono} aria-label="Mode chrono (R)" title={chrono ? "Revenir au Pomodoro (R)" : "Passer en chrono, sans limite (R)"} onClick={basculer}><Icone d={I.inverse} /></button>}
          {(bureau || window.documentPictureInPicture) && <Bouton label="Mini-fenêtre flottante" d={I.mini} onClick={ouvrirMini} />}
          <Bouton label="Réglages" d={I.regl} onClick={() => dialogue.current.showModal()} />
          <Bouton label={plein ? "Quitter le plein écran (F)" : "Plein écran (F)"} d={plein ? I.reduit : I.plein} onClick={basculerPlein} />
        </nav>
      </header>

      {lecture && <main className={`atelier ${cote ? "" : "seul"}`}>
        {lecteur}
        {cote && <aside aria-label="Marques et fiche">
          <div className="onglets" role="tablist">{[["marques", `Marques${marques.length ? ` (${marques.length})` : ""}`], ["fiche", "Fiche"]].map(([k, n]) => <button key={k} role="tab" aria-selected={onglet === k} onClick={() => setOnglet(k)}>{n}</button>)}<button className="fermer-cote" aria-label="Fermer le panneau" onClick={() => setCote(false)}>Fermer</button></div>
          <div className="contenu-cote">{contenuCote}</div>
          {!fini && <div className="vitrine" style={{ background: fond }}><p>{e.question}</p><div className="vitrine-page"><Article etape={s.etape} avance={avance} ecarte={s.ecarte} vue={0.24} /></div></div>}
        </aside>}
      </main>}
      {!lecture && <main>
        <section className="texte" key={s.etape}>
          <h1>{e.nom}{chrono && " "}{chrono && <small>chrono</small>}</h1>
          {masque && <button className="temps masque" title="Afficher le temps" onClick={basculerTemps}><Sablier key={sablier.tour} avance={sablier.avance} coule={actif} /><em>Temps masqué<small>Cliquez pour l'afficher</small></em></button>}
          {!fini && !masque && <div className={`temps ${e.id === "pause" ? "" : "cliquable"} ${mm.length > 2 ? "long" : ""}`} role="timer" aria-label={`${mm} minutes ${ss} secondes`} title={e.id === "pause" ? undefined : "Masquer le temps"} onClick={e.id === "pause" ? undefined : basculerTemps}><b><span key={mm}>{mm}</span></b>
            <div className="cote"><i className={actif && !chrono && sec <= 10 ? "bientot" : ""}><span key={!chrono && sec <= 10 ? sec : "x"}>{ss}</span></i><Sablier key={sablier.tour} avance={sablier.avance} coule={actif} /></div></div>}
          {!fini && <><p className="but">{decor ? decor.but : e.but}</p><p className="question">{e.question}</p></>}
          {fini && <div className="fiche">
            <dl className="bilan" aria-label="Bilan du temps">{[...PHASES, { id: "pause", nom: "Pauses" }].map((p) => { const m = Math.round(s.temps[p.id] / 60000), plus = p.id === "pause" ? 0 : m - r[p.id]; return (
              <div key={p.id} className={`t-${p.id}`}><dt>{p.nom}</dt><dd>{s.temps[p.id] > 0 && m === 0 ? "< 1" : m} min</dd><dd className="prevu">{p.id === "pause" ? "au total" : `prévu ${r[p.id]}${plus > 0 ? `, +${plus}` : ""}`}</dd></div>); })}</dl>
            <div className="etats" role="radiogroup" aria-label="État de lecture">{ETATS.map((x) => <button key={x} role="radio" aria-checked={x === etat} onClick={() => noter("etat", x)}>{x}</button>)}</div>
            <div className="pertinence" role="radiogroup" aria-label="Pertinence pour la thèse, sur 5"><span>Pertinence</span>{[1, 2, 3, 4, 5].map((n) => <button key={n} role="radio" aria-checked={fiche.note === n} aria-label={`${n} sur 5`} className={n <= fiche.note ? "oui" : ""} onClick={() => noter("note", fiche.note === n ? 0 : n)}>{n}</button>)}</div>
            <textarea id="fiche-idee" rows="3" value={fiche.idee} onChange={(x) => noter("idee", x.target.value)} placeholder={etat === "Écarté" ? "Pourquoi l'écarter, en une phrase" : "L'idée clé, en une phrase"} aria-label="Idée clé" />
          </div>}
          {fini && manque.length > 0 && <button className="manque" onClick={() => { const c = document.getElementById(manque[0][0]); c?.scrollIntoView({ block: "center" }); c?.focus(); }}>À compléter dans la fiche : {manque.map((x) => x[1]).join(", ")}</button>}
          <div className="actions efface">
            {e.id === "pause" ? <>
              <div className="commandes">
                <button className="c-jouer" onClick={jouer}><i><Trace d={actif ? T.pause : T.jouer} t={34} /></i>{action}</button>
                <button className="c-passer" title={`Aller à « ${ETAPES[s.etape + 1].nom} » (T)`} onClick={terminer}><i><Trace d={T.passer} t={28} /></i>{chrono && actif ? "Fin de pause" : "Passer la pause"}</button>
                <button className="c-autre" onClick={() => arret.current.showModal()}><i><Trace d={T.arreter} t={24} /></i>Arrêter</button>
                {s.etape === 1 && <button onClick={() => { agir({ t: "ecarter" }); noter("etat", ""); }}><i><Trace d={T.ecarter} t={24} /></i>Écarter l'article</button>}
              </div></> : <>
            {chrono && actif && <button className="principal" onClick={terminer}>{passer}</button>}
            {!fini && <button className={chrono && actif ? "second" : "principal"} onClick={jouer}>{action}</button>}
            {!fini && <button className="second bouton-noter" aria-expanded={notes} onClick={() => setNotes(!notes)}>{notes ? "Fermer la fiche" : "Noter"}</button>}
            {!fini && !(chrono && actif) && <button className="second" title="T" onClick={terminer}>{passer}</button>}
            {!fini && (pdf || avance > 0 || s.etape > 0) && <button className="second" onClick={() => arret.current.showModal()}>Arrêter</button>}
            {!pdf && s.etape === 0 && !actif && !notes && lectures.length + traces.length > 0 && <button className="second mes-lectures" onClick={() => voirLectures(lectures.length ? "lectures" : "historique")}>Mes lectures</button>}
            </>}
            {fini && <>
              <div className={`emporter-liste ${pdf ? "" : "seule"}`}>
                <button className="emporter" onClick={enregistrer}><Vignette type="fiche" /><span><b>Télécharger la fiche</b><small>Synthèse, citations et référence</small></span><i className={pris.fiche === fiche && pris.m1 === marques ? "fait" : ""}><Trace d={pris.fiche === fiche && pris.m1 === marques ? T.fait : T.telecharger} t={22} /></i></button>
                {pdf && <button className="emporter annote" disabled={charge} onClick={enregistrerAnnote}><Vignette type="article" /><span><b>{charge ? "Préparation…" : "Télécharger l'article annoté"}</b><small>{marques.length ? `${marques.length} marque${marques.length > 1 ? "s" : ""} dans le PDF` : "Aucune marque pour l'instant"}</small></span><i className={pris.pdf && pris.m2 === marques ? "fait" : ""}><Trace d={pris.pdf && pris.m2 === marques ? T.fait : T.telecharger} t={22} /></i></button>}
              </div>
              <div className="suites">
                {pdf && <button onClick={() => setRelire(true)}><Trace d={T.livre} t={20} />Relire l'article</button>}
                {bureau && enregistre && <button onClick={() => bureau.ouvrir(enregistre)}>Ouvrir le PDF</button>}
                <button onClick={suivant}>Article suivant<Trace d={T.passer} t={20} /></button>
              </div></>}
          </div>
        </section>
        {e.id !== "pause" && <div className={`scene ${notes || fini ? "avec-notes" : ""}`}>
          <Article etape={s.etape} avance={avance} ecarte={s.ecarte} />
          {(notes || fini) && <Notes key={e.id} ouvert={!!pdf} phase={fini ? null : e.id} {...{ fiche, noter, titre, setTitre: changerTitre, chercher, cherche: cherche || charge }} marques={marques} voir={pdf ? voir : null} fermer={fini ? null : () => { setNotes(false); setTimeout(() => document.querySelector(".bouton-noter")?.focus({ preventScroll: true }), 60); }} />}
          {!notes && !fini && !pdf && <button className="ouvrir-pdf" title="Ouvrir un PDF, ou le déposer ici" disabled={charge} onClick={() => choixPdf.current.click()}><Trace d={T.livre} t={26} /><span><b>{charge ? "Ouverture…" : "Ouvrir l'article en PDF"}</b><small>Facultatif, vous pouvez lire ailleurs</small></span></button>}
          {!notes && !fini && !pdf && <form className="ouvrir-lien" onSubmit={ouvrirLien}><input id="lien-article" list="dernier-lien" autoComplete="off" spellCheck={false} value={lien} onChange={(x) => setLien(x.target.value)} placeholder="ou collez un lien, un DOI" aria-label="Lien ou DOI de l'article" enterKeyHint="go" /><button disabled={charge || !lien.trim()}>Lire</button></form>}
        </div>}
      </main>}
      <datalist id="dernier-lien">{dernierLien() && <option value={dernierLien()}>Dernier article ouvert ici</option>}</datalist>
      <input ref={choixPdf} type="file" accept="application/pdf,.pdf" hidden onChange={(x) => { const f = x.target.files[0]; x.target.value = ""; ouvrirFichier(f); }} />
      {survol && <div className="depose">Déposez l'article ici</div>}

      <footer>
        {ETAPES.map((x, i) => {
          const q = s.ecarte && i > 0 ? 0 : s.etape > i ? 1 : s.etape === i ? avance : 0;
          return (
            <button key={i} className={`seg s-${x.id}`} style={{ flexGrow: r[x.id] }} aria-current={i === s.etape ? "step" : undefined}
              aria-label={`${x.nom}, ${r[x.id]} minutes`} onClick={() => i === s.etape ? dire("Vous êtes déjà à cette étape. « Arrêter » permet de la refaire.") : agir({ t: "aller", i, r })}>
              <span className="barre"><span style={{ transform: `scaleX(${q})` }} /></span>
              {lecture && !fini && i === s.etape && <svg className="petit-feutre" style={{ left: `${q * 100}%` }} viewBox="0 0 30 80" aria-hidden="true"><path d="M9 79 L20 74 L22 58 H8Z" fill={{ p1: "#E5B800", p2: "#3FBF8A", p3: "#E0246A" }[x.id]} /><path d="M7 58 H23 L28 42 H2Z" fill="#1A1F2B" /><rect x="2" width="26" height="42" rx="4" fill={{ p1: "#FFD93B", p2: "#8CEBC0", p3: "#FF9CC0" }[x.id]} /></svg>}
              <span className="nom">{x.id === "pause" ? null : <>{x.nom} </>}<em>{r[x.id]}<small> min</small></em></span>
            </button>
          );
        })}
        <button className="seg s-pdf" aria-current={fini ? "step" : undefined} aria-label="Fiche PDF : terminer et télécharger" title="Terminer l'article et télécharger sa fiche" onClick={() => { setRelire(false); agir({ t: "aller", i: FIN, r }); }}>
          <span className="barre"><span style={{ transform: `scaleX(${fini ? 1 : 0})` }} /></span><span className="nom">PDF</span>
        </button>
        <span className="signature"><Logo />{SIGNATURE}</span>
      </footer>

      {ailleurs && <div className="ailleurs" role="alertdialog" aria-label="PoFiMa est ouvert ailleurs"><div className="boite"><h2>PoFiMa est ouvert dans une autre fenêtre</h2><p>Celle-ci est en pause et ne joue plus aucun son. Rien n'est perdu.</p><button className="principal" autoFocus onClick={() => dispatchEvent(new Event("pofima-ici"))}>Continuer ici</button></div></div>}
      <div className="avis" role="status">{avis}</div>
      {neuve && !guide && !ailleurs && (!actif || e.id === "pause") && <div className="nouvelle" role="status"><p><b>Nouvelle version disponible</b><span>Vos notes et vos marques restent.</span></p><div><button className="plus-tard" onClick={() => { remise.current = neuve; setNeuve(""); }}>Plus tard</button><button className="recharger" onClick={mettreAJour}>Recharger</button></div></div>}

      <dialog ref={dialogue} onClose={() => setTimeout(() => { if (!document.activeElement?.matches(":focus-visible")) document.activeElement?.blur(); })} onClick={(x) => x.target === dialogue.current && dialogue.current.close()}>
        <div className="boite">
          <h2>Réglages</h2>
          {!fini && (pdf || avance > 0 || s.etape > 0) && <button className="ecouter arret-tel" onClick={() => { dialogue.current.close(); arret.current.showModal(); }}>Arrêter ou recommencer</button>}
          {PHASES.map((p) => <Compteur key={p.id} label={p.nom} v={r[p.id]} max={99} set={regler(p.id)} />)}
          <Compteur label="Pauses" v={r.pause} max={30} set={regler("pause")} />
          <Choix label="Afficher le temps en lisant" v={!r.tempsCache} set={(v) => regler("tempsCache")(!v)} />
          <Choix label="Enchaîner les étapes" v={r.auto} set={regler("auto")} />
          <Choix label="Plein écran au démarrage" v={r.plein} set={regler("plein")} />
          {bureau && <Choix label="Pause affichée en plein écran" v={r.pausePlein} set={regler("pausePlein")} />}
          <div className="ecoutes"><button className="ecouter" onClick={() => { dialogue.current.close(); preparerSon(); setSonsOuvert(true); }}>Choisir les sons</button></div>
          <label className="reglage"><span>Votre nom sur le PDF</span><input className="nom-pdf" value={r.lecteur} maxLength={60} onChange={(x) => regler("lecteur")(x.target.value)} /></label>
          <p className="touches">Espace : démarrer ou suspendre. T : étape suivante. N : noter. R : chrono. F : plein écran. Flèches : changer d'étape, ou de page dans l'article. Sur une sélection : H surligner, E passage clé, G garde-fou.</p>
          <div className="pile">{!fini && (pdf || avance > 0 || s.etape > 0) && <button className="ecouter arret-pc" onClick={() => { dialogue.current.close(); arret.current.showModal(); }}>Arrêter ou recommencer</button>}
          {lectures.length > 0 && <button className="ecouter" onClick={() => { dialogue.current.close(); voirLectures("lectures"); }}>Mes lectures ({lectures.length})</button>}
          <button className="ecouter" onClick={() => { dialogue.current.close(); voirLectures("historique"); }}>Historique{traces.length > 0 && ` (${traces.length})`}</button>
          {pdf && <button className="ecouter" onClick={() => { dialogue.current.close(); choixArticle.current.showModal(); }}>Ouvrir un autre article</button>}
          <button className="ecouter" onClick={() => { dialogue.current.close(); setAvisOuvert(true); }}>Donner mon avis</button>
          <button className="principal" onClick={() => dialogue.current.close()}>Fermer</button></div>
          <button className="revoir" onClick={() => { dialogue.current.close(); setEcoute(false); if (actif) agir({ t: "stop" }); setAccueil(true); }}>Revoir la présentation</button>
          <button className="revoir" onClick={() => { dialogue.current.close(); setEcoute(false); if (actif) agir({ t: "stop" }); setGuide(true); }}>Refaire la visite guidée</button>
          <p className="droits"><Logo />{SIGNATURE}</p>
        </div>
      </dialog>

      {conseils && !fini && e.id !== "pause" && <Conseils key={e.id} phase={e.id} type={fiche.type} fermer={() => setConseils(false)} />}
      {sonsOuvert && <div className="panneau-sons" tabIndex="-1" role="dialog" aria-label="Sons et ambiances">
        <div className="sons-tete"><h2>Sons</h2><label><span>{r.son ? "Activés" : "Coupés"}</span><input type="checkbox" role="switch" checked={r.son} aria-label="Activer les sons" onChange={(x) => { preparerSon(); setEcoute(x.target.checked); regler("son")(x.target.checked); }} /></label></div>
        <div className="tuiles">{Object.entries(SONS).map(([k, x]) => { const mis = r.sons.includes(k); return <button key={k} aria-pressed={mis} onClick={() => {
          if (k === "perso" && !monSon) return choixSon.current.click();
          preparerSon(); setEcoute(true); setR({ ...r, son: true, sons: [k] });
        }}><Icone d={x.trait} />{x.nom}</button>; })}</div>
        <p>Un seul son à la fois, en lecture comme en pause.</p>
        {r.son && flux && <p className={`en-cours ${enCours.etat}`} role="status">{{ charge: "Chargement : ", joue: "En lecture : ", coupe: "Connexion coupée, nouvel essai : ", illisible: "Fichier illisible, choisissez-en un autre : ", attente: "Cliquez pour lancer : " }[enCours.etat] || "Chargement : "}<b>{r.sons.includes("coran") ? `${SOURATES[r.sourate] || SOURATES[55]}, ${RECITATEURS[r.recitateur] || RECITATEURS.alafasy}` : monSon?.nom}</b>{enCours.etat === "joue" && enCours.d > 0 && ` ${enMin(enCours.t)} / ${enMin(enCours.d)}`}</p>}
        <label className="reglage"><span>Volume</span><input type="range" min="5" max="100" step="5" value={r.volume} onChange={(x) => regler("volume")(+x.target.value)} /></label>
        {r.sons.includes("horloge") && <label className="reglage"><span>Rythme du tic-tac</span><select value={r.horloge} onChange={(x) => { preparerSon(); setEcoute(true); regler("horloge")(x.target.value); }}>{Object.entries(HORLOGES).map(([k, h]) => <option key={k} value={k}>{h.nom}</option>)}</select></label>}
        {r.sons.includes("coran") && <><label className="reglage"><span>Sourate</span><select value={r.sourate in SOURATES ? r.sourate : 55} onChange={(x) => { preparerSon(); setEcoute(true); regler("sourate")(+x.target.value); }}><optgroup label="Souvent écoutées">{SOUVENT.map((k) => <option key={k} value={k}>{k}. {SOURATES[k]}</option>)}</optgroup><optgroup label="Les 114 sourates">{Object.entries(SOURATES).map(([k, n]) => <option key={k} value={k}>{k}. {n}</option>)}</optgroup></select></label>
          <label className="reglage"><span>Récitateur</span><select value={r.recitateur in RECITATEURS ? r.recitateur : "alafasy"} onChange={(x) => { preparerSon(); setEcoute(true); regler("recitateur")(x.target.value); }}>{Object.entries(RECITATEURS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label></>}
        {r.sons.includes("perso") && monSon && <div className="reglage mon-son"><span>{monSon.nom}</span><button onClick={() => choixSon.current.click()}>Changer</button><button onClick={() => { setR({ ...r, sons: ["horloge"] }); setEcoute(false); poserSon(null); garderSon(null).catch(() => {}); }}>Retirer</button></div>}
        <input ref={choixSon} type="file" accept="audio/*,.mp3,.m4a,.ogg,.opus,.wav,.flac" hidden onChange={(x) => { const f = x.target.files[0]; x.target.value = ""; preparerSon(); prendreSon(f); }} />
        <details><summary>Crédits des sons</summary><p>{CREDITS}</p></details>
        <div className="ecoutes"><button className="ecouter" onClick={() => { preparerSon(); sonner([523, 784]); }}>Signal de fin</button><button className="ecouter plein" onClick={() => setSonsOuvert(false)}>Fermer</button></div>
      </div>}
      <dialog ref={arret} className="confirme" onClick={(x) => x.target === arret.current && arret.current.close()}><div className="boite"><h2>Que voulez-vous faire ?</h2>
        <div className="choix-arret">
          {!chrono && <button onClick={() => { arret.current.close(); agir({ t: "plus", ms: 300000 }); dire("5 minutes de plus."); }}><b>Ajouter 5 minutes</b><small>Pour finir tranquillement cette étape.</small></button>}
          {e.id !== "pause" && <button onClick={() => { arret.current.close(); agir({ t: "refaire", r }); dire(`${e.nom} : le temps repart de zéro.`); }}><b>Refaire cette étape</b><small>Le temps repart de zéro. Marques et notes restent.</small></button>}
          <button onClick={() => { arret.current.close(); setGrand(false); agir({ t: "debut", r }); dire("On repart du survol. Vos marques et vos notes sont là."); }}><b>Recommencer l'article</b><small>Retour au survol, temps remis à zéro. Marques et notes restent.</small></button>
          <button onClick={() => { arret.current.close(); quitter(recommencer); }}><b>Quitter cet article</b><small>Il est rangé dans « Mes lectures ». Vous pourrez le reprendre.</small></button>
        </div><div className="ecoutes"><button className="ecouter" onClick={() => arret.current.close()}>Continuer la lecture</button></div></div></dialog>
      <Lectures boite={listeLectures} liste={lectures} {...{ volet, setVolet, traces }} ouverte={aGarder() ? fichier.current : ""}
        retirer={(x) => retirerTrace(x.id).then(relireTraces, () => dire("Cette ligne n'a pas pu être retirée."))} vider={() => viderTraces().then(relireTraces, () => dire("L'historique n'a pas pu être effacé."))} etapes={[...ETAPES.map((x) => x.nom), "Terminé"]} ouvrir={rouvrir} jeter={(x) => jeter(x.id).then(() => { if (x.id === fichier.current) fichier.current = ""; relister(); }).catch(() => dire("Cette lecture n'a pas pu être supprimée."))} />
      {guide && <Guide etapes={visite} fermer={finGuide} />}

      <dialog ref={choixArticle} className="confirme" onClick={(x) => x.target === choixArticle.current && choixArticle.current.close()}><div className="boite"><h2>Ouvrir un article</h2>
        <button className="principal" onClick={() => choixPdf.current.click()}>Choisir un fichier PDF</button>
        <form className="ouvrir-lien fixe" onSubmit={ouvrirLien}><input list="dernier-lien" autoComplete="off" spellCheck={false} value={lien} onChange={(x) => setLien(x.target.value)} placeholder="ou collez un lien, un DOI" aria-label="Lien ou DOI" /><button disabled={charge || !lien.trim()}>Lire</button></form>
        <div className="ecoutes"><button className="ecouter" onClick={() => choixArticle.current.close()}>Annuler</button></div></div></dialog>
      {avisOuvert && <Avis dire={dire} fermer={(suite) => { setAvisOuvert(false); setRetour((x) => (suite === "fini" ? { ...x, fini: true } : { ...x, seuil: (x.n || 0) + 5 })); }} />}

      <dialog ref={confirmer} className="confirme" onClose={() => setQuestion(null)}>{question && <div className="boite"><h2>{question.titre}</h2><p>{question.texte}</p>
        <div className="ecoutes"><button className="ecouter" onClick={() => confirmer.current.close()}>{question.non || (question.faire ? "Annuler" : "Fermer")}</button>{question.autre && <button className="ecouter" onClick={() => { confirmer.current.close(); setTimeout(question.autre.faire, 60); }}>{question.autre.nom}</button>}{question.lien && <a className="ecouter" href={question.lien} target="_blank" rel="noopener noreferrer">Ouvrir sa page</a>}{question.ajouter ? <button className="principal" onClick={() => { confirmer.current.close(); choixPdf.current.click(); }}>Ajouter le PDF</button> : question.faire && <button className="principal" onClick={() => { confirmer.current.close(); question.faire(); }}>{question.oui}</button>}</div></div>}</dialog>

      {mini && createPortal(
        <div className={`mini ${e.id}`} style={{ background: sombre }}>
          {!fini && <Sablier key={sablier.tour} avance={sablier.avance} coule={actif} />}
          <div className="mini-temps"><span>{e.nom}</span><strong>{fini ? "Fin" : `${mm}:${ss}`}</strong></div>
          <div className="mini-actions">{!fini && <><button onClick={jouer}>{action}</button>{!bureau && <button onClick={terminer}>Passer</button>}</>}
            {bureau && <button onClick={() => { bureau.montrer(); mini.close(); }}>Agrandir</button>}</div>
          <span className="fil"><span style={{ transform: `scaleX(${avance})` }} /></span>
        </div>, mini.document.body)}
    </div>
  );
}
createRoot(document.getElementById("racine")).render(<App />);
