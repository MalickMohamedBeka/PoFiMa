import React, { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { createPortal } from "react-dom";
import TICS from "./tics.b64";
import { creerPdf } from "./fiche-pdf.js";
import { MARINE, NOM, SIGNATURE } from "./marque.js";
import Accueil, { Logo } from "./accueil.jsx";

/* ---------- Contenu ---------- */
const PHASES = [
  { id: "p1", nom: "Survoler", but: "Titre, résumé, introduction, intertitres, conclusion. Rien d'autre.", question: "Mérite-t-il une lecture complète ?" },
  { id: "p2", nom: "Lire", but: "Le corps du texte, les figures et les tableaux. Laissez les détails de preuve.", question: "Que démontrent vraiment les données ?" },
  { id: "p3", nom: "Critiquer", but: "Les hypothèses, les biais, ce que les auteurs ne disent pas.", question: "Qu'est-ce que j'en garde pour la thèse ?" },
];
const PAUSES = [
  { id: "pause", nom: "Pause", but: "Levez-vous et regardez au loin.", question: "S'il ne vaut pas une lecture complète, écartez-le." },
  { id: "pause", nom: "Pause", but: "Levez-vous et regardez au loin.", question: "Au retour, on passe à la critique." },
];
const ETAPES = [PHASES[0], PAUSES[0], PHASES[1], PAUSES[1], PHASES[2]];
const FIN = ETAPES.length;
const TEINTES = {
  p1: ["#1B4B8F", "#113463"], p2: ["#14574A", "#0C3B32"], p3: ["#6B2145", "#48142E"],
  pause: ["#C9DCE3", "#1F4747"], fin: [MARINE, "#141E2C"],
};
const DEFAUT = { p1: 10, p2: 25, p3: 15, pause: 5, son: true, pausePlein: true, lecteur: "", tictac: true, horloge: "classique", volume: 70, plein: true, auto: true };
const CLE = "pomodoro-lecture-v1";

const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } };
const ecrire = (o) => { try { localStorage.setItem(CLE, JSON.stringify(o)); } catch {} };
const minutes = (i, r) => (ETAPES[i] ? r[ETAPES[i].id] : 0);
const duree = (i, r) => minutes(i, r) * 60000;
const borne = (v, a, b) => Math.min(b, Math.max(a, v));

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
    case "aller": return { ...s, ecarte: false, depuis: Date.now(), etape: a.i, reste: duree(a.i, a.r), fin: s.fin && a.i < FIN ? Date.now() + duree(a.i, a.r) : null };
    case "zero": return { ...s, temps: NEUF, debut: null, ecarte: false, chrono: false, etape: 0, reste: duree(0, a.r), fin: null };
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
let audio, sortie, busTic, battements = null, dernierTic = 0, niveau = 0.7;
function preparerSon() {
  try {
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)();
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
    if (quand > la + 1200) break;
    battre(audio.currentTime + (quand - la) / 1000, k); dernierTic = quand;
  }
}
function essayerTic(nom) {
  preparerSon(); if (!audio) return;
  ouvrirBus();
  for (let i = 0; i < 6; i++) battre(audio.currentTime + 0.12 + (i * HORLOGES[nom].pas) / 1000, i);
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

function Article({ etape, avance, ecarte }) {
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
  const pan = etape === FIN ? 0 : pointe ? borne((pointe.y - 330) / 1130, 0, 0.42) : 0;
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

function Horizon({ avance }) {
  return (
    <svg className="horizon" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <circle cx="1130" cy={250 + avance * 420} r="150" fill="#FFF6D6" />
      <path d="M0 610 C260 520 420 600 640 560 S1040 440 1260 530 S1500 560 1600 510 V900 H0Z" fill="#9DBFC5" />
      <path d="M0 700 C200 640 480 720 760 660 S1240 590 1600 680 V900 H0Z" fill="#6A9799" />
      <path d="M0 780 C320 720 620 810 960 750 S1420 740 1600 770 V900 H0Z" fill="#3B6B6B" />
    </svg>
  );
}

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
  const saisir = (t) => { setTexte(t); const n = parseInt(t, 10); if (n >= 1 && n <= max) set(n); };
  return (
    <div className="reglage"><span>{label}</span>
      <div className="pas">
        <button aria-label={`${label} : moins une minute`} onClick={() => set(Math.max(1, v - 1))}>−</button>
        <input type="number" inputMode="numeric" min="1" max={max} aria-label={`${label}, en minutes`} value={texte ?? v}
          onFocus={(e) => e.target.select()} onChange={(e) => saisir(e.target.value)} onBlur={() => setTexte(null)} />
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
const VIDE = { doi: "", etat: "", idee: "", auteurs: "", annee: "", source: "", type: "Article", mots: "", note: 0, probleme: "", methode: "", resultats: "", limites: "", these: "" };
// La synthèse suit les trois phases : on note au fil de la lecture
const SECTIONS = [
  { cle: "probleme", phase: "p1", nom: "Problème et objectif", aide: "Quelle question, pour quel besoin ?" },
  { cle: "methode", phase: "p2", nom: "Méthode et données", aide: "Approche, matériel, taille de l'échantillon" },
  { cle: "resultats", phase: "p2", nom: "Résultats clés", aide: "Les chiffres à retenir" },
  { cle: "limites", phase: "p3", nom: "Limites et biais", aide: "Ce qui fragilise les conclusions" },
  { cle: "these", phase: "p3", nom: "Intérêt pour la thèse", aide: "Où et comment je m'en sers" },
];
const extraireDoi = (t) => (t.match(/10\.\d{4,9}\/[^\s"<>]+/) || [""])[0].replace(/[.,;)]+$/, "");
const brut = (t) => new DOMParser().parseFromString(String(t || ""), "text/html").body.textContent.replace(/\s+/g, " ").trim();
// Registre public Crossref : seul le DOI est envoyé, et seulement quand on clique
async function chercherDoi(doi) {
  const x = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, { signal: AbortSignal.timeout(12000) });
  if (x.status === 404) throw new Error("absent");
  if (!x.ok) throw new Error("reseau");
  const m = (await x.json()).message;
  const type = { "journal-article": "Article", "proceedings-article": "Conférence", dissertation: "Thèse", book: "Livre ou chapitre", "book-chapter": "Livre ou chapitre" }[m.type] || "Autre";
  return { titre: brut(m.title?.[0]), auteurs: (m.author || []).map((a) => brut([a.given, a.family].filter(Boolean).join(" ") || a.name)).join(", "), annee: String(m.issued?.["date-parts"]?.[0]?.[0] || ""), source: brut(m["container-title"]?.[0] || m.publisher), type };
}

/* La feuille devient la fiche : une page à remplir */
function Notes({ phase, fiche, noter, titre, setTitre, chercher, cherche, fermer }) {
  const tout = !phase, ref = tout || phase === "p1";
  const champ = (cle, nom, aide, plus) => <label className={`champ ${plus || ""}`}><span>{nom}</span><input id={`note-${cle}`} value={fiche[cle]} placeholder={aide} onChange={(x) => noter(cle, x.target.value)} /></label>;
  return (
    <div className="notes" role="region" aria-label="Fiche de lecture">
      <div className="notes-tete"><h2>Fiche de lecture</h2>{fermer && <button onClick={fermer}>Fermer</button>}</div>
      {ref && <div className="reference">
        <label className="champ large"><span>DOI ou lien</span>
          <div className="doi"><input id="note-doi" value={fiche.doi} placeholder="10.1000/xyz" onChange={(x) => noter("doi", x.target.value)} />
            {!ENCADRE && <button disabled={cherche || !extraireDoi(fiche.doi)} onClick={chercher}>{cherche ? "Recherche…" : "Remplir"}</button>}</div></label>
        <label className="champ large"><span>Titre</span><textarea id="note-titre" rows="1" value={titre} onChange={(x) => setTitre(x.target.value.replace(/\n/g, " "))} /></label>
        {champ("auteurs", "Auteurs", "", "large")}
        {champ("source", "Revue, conférence ou université", "")}
        {champ("annee", "Année", "")}
        {champ("mots", "Mots-clés", "")}
        <label className="champ"><span>Type</span><select id="note-type" value={fiche.type} onChange={(x) => noter("type", x.target.value)}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
      </div>}
      {SECTIONS.filter((x) => tout || x.phase === phase).map((x) => (
        <label key={x.cle} className="champ section"><span className={`trait t-${x.phase}`}>{x.nom}</span>
          <textarea id={`note-${x.cle}`} rows="3" value={fiche[x.cle]} placeholder={x.aide} onChange={(ev) => noter(x.cle, ev.target.value)} /></label>
      ))}
    </div>
  );
}
function nommer(titre, debut) {
  const d = new Date(debut || Date.now()), p = (n) => String(n).padStart(2, "0");
  const court = titre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60).replace(/-$/, "") || "sans-titre";
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}h${p(d.getMinutes())}_${court}.pdf`;
}
const bureau = window.bureau; // présent seulement dans le programme Windows
const ENCADRE = window.self !== window.top; // aperçu intégré : les téléchargements y sont bloqués

/* ---------- Application ---------- */
function App() {
  const garde = useMemo(lire, []);
  const [accueil, setAccueil] = useState(!garde.accueil);
  const finAccueil = useRef(() => setAccueil(false)).current;
  const [r, setR] = useState(() => { const x = { ...DEFAUT, ...garde.r }; return HORLOGES[x.horloge] ? x : { ...x, horloge: "classique" }; });
  const [titre, setTitre] = useState(garde.titre || "");
  const [s, agir] = useReducer(reducteur, null, () => {
    const etape = garde.etape ?? 0;
    return { etape, reste: garde.reste ?? duree(etape, { ...DEFAUT, ...garde.r }), fin: null, cloche: 0, depuis: 0, temps: { ...NEUF, ...garde.temps }, debut: garde.debut || null, ecarte: !!garde.ecarte, chrono: !!garde.chrono };
  });
  const [fiche, setFiche] = useState({ ...VIDE, ...garde.fiche });
  const [notes, setNotes] = useState(false);
  const [cherche, setCherche] = useState(false);
  const [enregistre, setEnregistre] = useState("");
  const depot = useRef(null);
  // Le titre s'affiche en entier : le champ suit la hauteur du texte
  const champTitre = useRef(null);
  useEffect(() => {
    const f = () => { const c = champTitre.current; if (c) { c.style.height = "auto"; c.style.height = c.scrollHeight + 2 + "px"; } };
    f(); addEventListener("resize", f); document.fonts?.ready.then(f); return () => removeEventListener("resize", f);
  }, [titre, accueil]);
  const [plein, setPlein] = useState(false);
  const [calme, setCalme] = useState(false);
  const [avis, setAvis] = useState("");
  const [mini, setMini] = useState(null);
  const dialogue = useRef(null);
  const rRef = useRef(r); rRef.current = r;
  const sRef = useRef(s); sRef.current = s;

  const fini = s.etape === FIN;
  const e = fini ? { id: "fin", nom: s.ecarte ? "Article écarté" : "Article terminé" } : ETAPES[s.etape];
  const total = duree(s.etape, r);
  const chrono = s.chrono && !fini;
  const part = 1 - s.reste / total; // en chrono, on s'approche de la fin sans jamais l'atteindre
  const avance = fini ? 1 : chrono && part > 0.8 ? 1 - 0.2 * Math.exp(-(part - 0.8) / 0.2) : borne(part, 0, 1);
  const sec = chrono ? Math.max(0, Math.floor((total - s.reste) / 1000)) : Math.ceil(s.reste / 1000), mm = String(Math.floor(sec / 60)).padStart(2, "0"), ss = String(sec % 60).padStart(2, "0");
  const actif = !!s.fin;
  const [fond, sombre] = TEINTES[e.id];

  // Battement dans un worker : les onglets en arrière-plan ne le ralentissent pas
  useEffect(() => {
    const tic = () => {
      const { son, tictac, horloge } = rRef.current, { fin } = sRef.current;
      if (fin && son && tictac) programmerTic(fin, horloge, sRef.current.chrono);
      agir({ t: "tic", r: rRef.current });
    };
    let w, id;
    try { w = new Worker(URL.createObjectURL(new Blob(["setInterval(()=>postMessage(0),250)"]))); w.onmessage = tic; w.onerror = () => { id = id || setInterval(tic, 250); }; }
    catch { id = setInterval(tic, 250); }
    return () => { w && w.terminate(); clearInterval(id); };
  }, []);

  useEffect(() => { if (s.cloche) sonner(fini ? [523, 659, 784, 1047] : e.id === "pause" ? [784, 523] : [523, 784]); }, [s.cloche]);
  useEffect(() => { reglerNiveau(r.son ? r.volume / 100 : 0); }, [r.son, r.volume]);
  useEffect(() => taireTic, [s.fin, r.tictac, r.son, r.horloge]);
  useEffect(() => { ecrire({ r, titre, fiche, etape: s.etape, reste: s.reste, temps: solder(s).temps, debut: s.debut, ecarte: s.ecarte, chrono: s.chrono, accueil: !accueil }); }, [accueil, r, titre, fiche, s.etape, sec, actif, s.chrono]);
  useEffect(() => { document.title = fini ? "Article terminé" : actif ? `${mm}:${ss} ${e.nom}` : NOM; }, [sec, actif, s.etape]);

  // Écran maintenu allumé pendant une phase
  useEffect(() => {
    if (!actif || !navigator.wakeLock) return;
    let v, mort = false;
    const prendre = () => document.visibilityState === "visible" && navigator.wakeLock.request("screen").then((x) => { v = x; if (mort) x.release(); }).catch(() => {});
    prendre(); document.addEventListener("visibilitychange", prendre);
    return () => { mort = true; document.removeEventListener("visibilitychange", prendre); v && v.release(); };
  }, [actif]);

  const dire = (m) => setAvis(m);
  useEffect(() => { if (!avis) return; const t = setTimeout(() => setAvis(""), 6000); return () => clearTimeout(t); }, [avis]);

  const ouvrirPlein = async (bavard) => {
    if (bureau) return bureau.plein(true);
    try { await document.documentElement.requestFullscreen(); }
    catch { if (bavard) dire(/iPhone/.test(navigator.userAgent) ? "Sur iPhone : Partager, puis « Sur l'écran d'accueil » pour l'avoir en grand." : "Le plein écran est bloqué ici. Ouvrez l'application dans votre navigateur."); }
  };
  const basculerPlein = () => bureau ? bureau.plein(!plein) : document.fullscreenElement ? document.exitFullscreen() : ouvrirPlein(true);
  const jouer = () => {
    preparerSon();
    if (fini) return;
    if (actif) return agir({ t: "stop" });
    if (r.plein && !plein && !mini) ouvrirPlein(true);
    agir({ t: "jouer" });
  };
  const basculer = () => {
    if (fini) return;
    const depasse = s.chrono && s.reste <= 0;
    agir({ t: "bascule", r });
    dire(!s.chrono ? "Chrono : le temps monte, sans limite. « Terminé » passe à la suite." : depasse ? "Pomodoro : durée prévue dépassée, le décompte repart au début de la phase." : "Pomodoro : le décompte reprend là où vous en êtes.");
  };
  const terminer = () => { preparerSon(); agir({ t: "terminer", r }); };
  const suivant = () => { agir({ t: "zero", r }); setTitre(""); setFiche(VIDE); setNotes(false); setEnregistre(""); };
  const etat = fiche.etat || (s.ecarte ? "Écarté" : "Lu");
  const noter = (cle, v) => { setFiche((f) => ({ ...f, [cle]: v })); setEnregistre(""); };
  const chercher = async () => {
    setCherche(true);
    try { const { titre: t, ...m } = await chercherDoi(extraireDoi(fiche.doi)); if (t) setTitre(t); setFiche((f) => ({ ...f, ...m, doi: `https://doi.org/${extraireDoi(f.doi)}` })); dire("Référence remplie. Vérifiez-la d'un coup d'œil."); }
    catch (x) { dire(x.message === "absent" ? "Ce DOI n'est pas dans Crossref. Remplissez à la main." : "Pas de réponse de Crossref. Vérifiez la connexion."); }
    setCherche(false);
  };
  useEffect(() => { if (ENCADRE) window.claude?.use?.("downloads").then((x) => { depot.current = x; }).catch(() => {}); }, []);
  const manque = [["note-titre", "titre", titre], ["note-auteurs", "auteurs", fiche.auteurs], ["note-source", "revue", fiche.source], ["note-annee", "année", fiche.annee]].filter((x) => !x[2].trim());
  const enregistrer = async () => {
    const nom = nommer(titre, s.debut);
    try {
      const pdf = creerPdf({ titre, fiche, etat, temps: s.temps, debut: s.debut, lecteur: r.lecteur, prevu: r, signature: SIGNATURE, phases: PHASES, sections: SECTIONS });
      if (bureau) { dire(`Enregistré : ${await bureau.enregistrer(nom, pdf)}`); return setEnregistre(nom); }
      const blob = new Blob([pdf], { type: "application/pdf" });
      if (ENCADRE) {
        if (!depot.current) return dire("L'aperçu ne permet pas de télécharger ici. Utilisez le programme ou le site.");
        await depot.current.save({ filename: nom, data: blob }); return dire("PDF téléchargé.");
      }
      const f = new File([blob], nom, { type: "application/pdf" });
      if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f] });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nom; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000); dire("PDF téléchargé.");
    } catch (x) { if (x?.name === "AbortError" || x?.code === "declined") return; dire("Le PDF n'a pas été enregistré. Réessayez."); }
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
  const clavier = useRef(null);
  useEffect(() => { const f = (ev) => clavier.current(ev); addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  useEffect(() => {
    clavier.current = (ev) => {
      if (accueil) return;
      if (ev.key === "Escape" && notes && !fini && !dialogue.current?.open) { document.activeElement?.blur(); return setNotes(false); }
      if (ev.ctrlKey || ev.metaKey || ev.altKey || dialogue.current?.open || /INPUT|BUTTON|TEXTAREA|SELECT/.test(ev.target.tagName) && (ev.target.tagName !== "BUTTON" || ev.key === " ")) return;
      if (ev.key === " ") { ev.preventDefault(); jouer(); }
      if (ev.key.toLowerCase() === "f") basculerPlein();
      if (ev.key.toLowerCase() === "r") basculer();
      if (ev.key.toLowerCase() === "n" && !fini && e.id !== "pause") { ev.preventDefault(); setNotes(true); }
      if (ev.key === "Escape" && bureau && plein) bureau.plein(false);
      if (ev.key === "ArrowRight" && !fini) agir({ t: "aller", i: s.etape + 1, r });
      if (ev.key === "ArrowLeft" && s.etape > 0) agir({ t: "aller", i: s.etape - 1, r });
    };
  });
  // Programme Windows : icône près de l'horloge, pause qui passe devant, commandes à distance
  const ordres = useRef({}); ordres.current = { jouer, mini: ouvrirMini, veille: () => actif && agir({ t: "stop" }) };
  useEffect(() => bureau?.surOrdre((o) => ordres.current[o]?.()), []);
  useEffect(() => { bureau?.etat({ actif, fini, nom: e.nom, reste: fini ? "" : `${mm}:${ss}`, pause: e.id === "pause", titre }); }, [actif, s.etape, sec, titre]);
  useEffect(() => { if (s.cloche) bureau?.etape({ pause: e.id === "pause", fini, plein: r.pausePlein }); }, [s.cloche]);
  // En plein écran, les commandes s'effacent quand on lit
  useEffect(() => {
    if (!plein || !actif || notes) return setCalme(false);
    let t; const b = () => { setCalme(false); clearTimeout(t); t = setTimeout(() => setCalme(true), 3500); };
    b(); addEventListener("pointermove", b); addEventListener("keydown", b);
    return () => { clearTimeout(t); removeEventListener("pointermove", b); removeEventListener("keydown", b); };
  }, [plein, actif, notes]);

  const regler = (cle) => (v) => { const n = { ...r, [cle]: v }; agir({ t: "regler", avant: r, r: n }); setR(n); };
  const avant = useRef(fond), courant = useRef(fond);
  if (courant.current !== fond) { avant.current = courant.current; courant.current = fond; }
  const sablier = chrono ? { avance: (sec % 60) / 60, tour: Math.floor(sec / 60) } : { avance, tour: 0 }; // en chrono, il se retourne chaque minute
  const action = actif ? "Suspendre" : avance > 0 ? "Reprendre" : "Commencer";

  if (accueil) return <Accueil {...{ Article, r, regler, Compteur, fermer: finAccueil }} />;

  return (
    <div className={`app ${e.id} ${calme ? "calme" : ""}`} style={{ background: avant.current, "--sombre": sombre }}
      onClick={(x) => { if (x.detail > 0) x.target.closest("button")?.blur(); }}>
      <div className="balayage" key={s.etape} style={{ background: fond }} />
      {e.id === "pause" ? <Horizon avance={avance} /> : null}

      <header>
        <textarea ref={champTitre} rows="1" className={titre.length > 130 ? "tres-long" : titre.length > 65 ? "long" : ""} value={titre} onChange={(x) => setTitre(x.target.value.replace(/\s*\n\s*/g, " "))} onKeyDown={(x) => { if (x.key === "Enter") { x.preventDefault(); x.target.blur(); } }} placeholder="Titre de l'article à lire" aria-label="Titre de l'article" maxLength={400} />
        <nav className="efface">
          <Bouton label={r.son ? "Couper le son" : "Activer le son"} d={r.son ? I.son : I.muet} onClick={() => regler("son")(!r.son)} />
          {!fini && <button className="ico" aria-pressed={chrono} aria-label="Mode chrono (R)" title={chrono ? "Revenir au Pomodoro (R)" : "Passer en chrono, sans limite (R)"} onClick={basculer}><Icone d={I.inverse} /></button>}
          {(bureau || window.documentPictureInPicture) && <Bouton label="Mini-fenêtre flottante" d={I.mini} onClick={ouvrirMini} />}
          <Bouton label="Réglages" d={I.regl} onClick={() => dialogue.current.showModal()} />
          <Bouton label={plein ? "Quitter le plein écran (F)" : "Plein écran (F)"} d={plein ? I.reduit : I.plein} onClick={basculerPlein} />
        </nav>
      </header>

      <main>
        <section className="texte" key={s.etape}>
          <h1>{e.nom}{chrono && " "}{chrono && <small>chrono</small>}</h1>
          {!fini && <div className={`temps ${mm.length > 2 ? "long" : ""}`} role="timer" aria-label={`${mm} minutes ${ss} secondes`}><b><span key={mm}>{mm}</span></b>
            <div className="cote"><i className={actif && !chrono && sec <= 10 ? "bientot" : ""}><span key={!chrono && sec <= 10 ? sec : "x"}>{ss}</span></i><Sablier key={sablier.tour} avance={sablier.avance} coule={actif} /></div></div>}
          {!fini && <><p className="but">{e.but}</p><p className="question">{e.question}</p></>}
          {fini && <div className="fiche">
            <dl className="bilan" aria-label="Bilan du temps">{[...PHASES, { id: "pause", nom: "Pauses" }].map((p) => { const m = Math.round(s.temps[p.id] / 60000), plus = p.id === "pause" ? 0 : m - r[p.id]; return (
              <div key={p.id} className={`t-${p.id}`}><dt>{p.nom}</dt><dd>{s.temps[p.id] > 0 && m === 0 ? "< 1" : m} min</dd><dd className="prevu">{p.id === "pause" ? "au total" : `prévu ${r[p.id]}${plus > 0 ? `, +${plus}` : ""}`}</dd></div>); })}</dl>
            <div className="etats" role="radiogroup" aria-label="État de lecture">{ETATS.map((x) => <button key={x} role="radio" aria-checked={x === etat} onClick={() => noter("etat", x)}>{x}</button>)}</div>
            <div className="pertinence" role="radiogroup" aria-label="Pertinence pour la thèse, sur 5"><span>Pertinence</span>{[1, 2, 3, 4, 5].map((n) => <button key={n} role="radio" aria-checked={fiche.note === n} aria-label={`${n} sur 5`} className={n <= fiche.note ? "oui" : ""} onClick={() => noter("note", fiche.note === n ? 0 : n)}>{n}</button>)}</div>
            <textarea id="fiche-idee" rows="3" value={fiche.idee} onChange={(x) => noter("idee", x.target.value)} placeholder={etat === "Écarté" ? "Pourquoi l'écarter, en une phrase" : "L'idée clé, en une phrase"} aria-label="Idée clé" />
          </div>}
          {fini && manque.length > 0 && <button className="manque" onClick={() => { const c = document.getElementById(manque[0][0]); c?.scrollIntoView({ block: "center" }); c?.focus(); }}>À compléter avant le PDF : {manque.map((x) => x[1]).join(", ")}</button>}
          <div className="actions efface">
            {chrono && actif && <button className="principal" onClick={terminer}>{e.id === "pause" ? "Fin de pause" : "Terminé"}</button>}
            {!fini && <button className={chrono && actif ? "second" : "principal"} onClick={jouer}>{action}</button>}
            {!fini && e.id !== "pause" && <button className="second" aria-expanded={notes} onClick={() => setNotes(!notes)}>{notes ? "Fermer la fiche" : "Noter"}</button>}
            {s.etape === 1 && <button className="second" onClick={() => { agir({ t: "ecarter" }); noter("etat", "Écarté"); }}>Écarter l'article</button>}
            {fini && <><button className="principal" onClick={enregistrer}>Télécharger le PDF</button>
              {bureau && enregistre && <button className="second" onClick={() => bureau.ouvrir(enregistre)}>Ouvrir</button>}
              <button className="second" onClick={suivant}>Article suivant</button></>}
          </div>
        </section>
        {e.id !== "pause" && <div className={`scene ${notes || fini ? "avec-notes" : ""}`}>
          <Article etape={s.etape} avance={avance} ecarte={s.ecarte} />
          {(notes || fini) && <Notes key={e.id} phase={fini ? null : e.id} {...{ fiche, noter, titre, setTitre, chercher, cherche }} fermer={fini ? null : () => setNotes(false)} />}
        </div>}
      </main>

      <footer>
        {ETAPES.map((x, i) => {
          const q = s.ecarte && i > 0 ? 0 : s.etape > i ? 1 : s.etape === i ? avance : 0;
          return (
            <button key={i} className={`seg s-${x.id}`} style={{ flexGrow: r[x.id] }} aria-current={i === s.etape ? "step" : undefined}
              aria-label={`${x.nom}, ${r[x.id]} minutes`} onClick={() => agir({ t: "aller", i, r })}>
              <span className="barre"><span style={{ transform: `scaleX(${q})` }} /></span>
              <span className="nom">{x.id === "pause" ? null : <>{x.nom} </>}<em>{r[x.id]}<small> min</small></em></span>
            </button>
          );
        })}
        <button className="seg s-pdf" aria-current={fini ? "step" : undefined} aria-label="Fiche PDF : terminer et télécharger" title="Terminer l'article et télécharger sa fiche" onClick={() => agir({ t: "aller", i: FIN, r })}>
          <span className="barre"><span style={{ transform: `scaleX(${fini ? 1 : 0})` }} /></span><span className="nom">PDF</span>
        </button>
        <span className="signature"><Logo />{SIGNATURE}</span>
      </footer>

      <div className="avis" role="status">{avis}</div>

      <dialog ref={dialogue} onClose={() => setTimeout(() => document.activeElement?.blur())} onClick={(x) => x.target === dialogue.current && dialogue.current.close()}>
        <div className="boite">
          <h2>Réglages</h2>
          {PHASES.map((p) => <Compteur key={p.id} label={p.nom} v={r[p.id]} max={99} set={regler(p.id)} />)}
          <Compteur label="Pauses" v={r.pause} max={30} set={regler("pause")} />
          <Choix label="Enchaîner les étapes" v={r.auto} set={regler("auto")} />
          <Choix label="Plein écran au démarrage" v={r.plein} set={regler("plein")} />
          {bureau && <Choix label="Pause affichée en plein écran" v={r.pausePlein} set={regler("pausePlein")} />}
          <Choix label="Son" v={r.son} set={regler("son")} />
          <Choix label="Tic-tac de l'horloge" v={r.tictac} set={regler("tictac")} />
          <label className="reglage"><span>Rythme de l'horloge</span>
            <select value={r.horloge} onChange={(x) => { const h = x.target.value; regler("horloge")(h); if (!actif) { taireTic(); essayerTic(h); } }}>
              {Object.entries(HORLOGES).map(([k, h]) => <option key={k} value={k}>{h.nom}</option>)}
            </select></label>
          <label className="reglage"><span>Volume</span><input type="range" min="5" max="100" step="5" value={r.volume} onChange={(x) => regler("volume")(+x.target.value)} /></label>
          <div className="ecoutes">
            <button className="ecouter" onClick={() => { taireTic(); essayerTic(r.horloge); }}>Écouter le tic-tac</button>
            <button className="ecouter" onClick={() => { preparerSon(); sonner([523, 784]); }}>Écouter le signal</button>
          </div>
          <label className="reglage"><span>Votre nom sur le PDF</span><input className="nom-pdf" value={r.lecteur} maxLength={60} onChange={(x) => regler("lecteur")(x.target.value)} /></label>
          <p>Espace : démarrer ou suspendre. N : noter. R : chrono. F : plein écran. Flèches : changer d'étape.</p>
          <button className="principal" onClick={() => dialogue.current.close()}>Fermer</button>
          <button className="revoir" onClick={() => { dialogue.current.close(); if (actif) agir({ t: "stop" }); setAccueil(true); }}>Revoir la présentation</button>
          <p className="droits"><Logo />{SIGNATURE}</p>
        </div>
      </dialog>

      {mini && createPortal(
        <div className={`mini ${e.id}`} style={{ background: sombre }}>
          {!fini && <Sablier key={sablier.tour} avance={sablier.avance} coule={actif} />}
          <div className="mini-temps"><span>{e.nom}</span><strong>{fini ? "Fin" : `${mm}:${ss}`}</strong></div>
          <div className="mini-actions">{chrono && actif ? <button onClick={terminer}>Terminé</button> : !fini && <button onClick={jouer}>{action}</button>}
            {bureau && <button onClick={() => { bureau.montrer(); mini.close(); }}>Agrandir</button>}</div>
          <span className="fil"><span style={{ transform: `scaleX(${avance})` }} /></span>
        </div>, mini.document.body)}
    </div>
  );
}
createRoot(document.getElementById("racine")).render(<App />);
