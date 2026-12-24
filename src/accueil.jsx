import React, { useEffect, useRef, useState } from "react";
import { PAGE, ARC, NOM, SIGNATURE } from "./marque.js";

export function Logo({ page = "currentColor", anime }) {
  return (
    <svg className={`logo ${anime ? "anime" : ""}`} viewBox="246 226 536 572" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="35">
      <path d={PAGE} pathLength="1" stroke={page} /><path d={ARC} pathLength="1" stroke="var(--corail)" />
    </svg>
  );
}

const DEMO = [
  { id: "p1", etape: 0, fond: "#1B4B8F", nom: "Survoler", texte: "Titre, résumé, conclusion. L'article mérite-t-il la suite ?" },
  { id: "p2", etape: 2, fond: "#14574A", nom: "Lire", texte: "Le corps du texte et les figures. Que montrent les données ?" },
  { id: "p3", etape: 4, fond: "#6B2145", nom: "Critiquer", texte: "Les limites et les biais. Qu'est-ce que j'en garde ?" },
];
const FIXE = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Présentation du premier lancement
export default function Accueil({ Article, r, regler, Compteur, fermer }) {
  const [i, setI] = useState(0);
  const [t, setT] = useState(0); // temps écoulé dans l'écran, en ms
  const titre = useRef(null);
  useEffect(() => {
    setT(FIXE() ? 3600 : 0); titre.current?.focus({ preventScroll: true });
    if (FIXE() || i === 3) return;
    const debut = performance.now(), id = setInterval(() => setT(performance.now() - debut), 60);
    return () => clearInterval(id);
  }, [i]);
  useEffect(() => {
    const k = (e) => {
      if (/INPUT/.test(e.target.tagName)) return;
      if (e.key === "ArrowRight") setI((x) => Math.min(3, x + 1));
      if (e.key === "ArrowLeft") setI((x) => Math.max(0, x - 1));
      if (e.key === "Escape") fermer(true);
    };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [fermer]);

  const tour = 5200, n = i === 1 ? Math.floor(t / tour) % 3 : 0, avance = Math.min(1, (t % tour) / (tour - 700));
  const demo = DEMO[n], fond = i === 1 ? demo.fond : "#1E2B3D";
  const bas = Math.max(0, 600 - Math.floor(t / 1000)), haut = 1800 + Math.floor(t / 1000);
  const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div className={`accueil ecran${i}`} style={{ background: fond }} role="dialog" aria-modal="true" aria-label={`Présentation de ${NOM}`}>
      <div className="accueil-tete"><span className="marque">{i > 0 && <><Logo page="#fff" />{NOM}</>}</span>{i < 3 && <button className="lien" onClick={() => fermer(true)}>Passer</button>}</div>
      <div className="accueil-corps" key={i}>
        {i === 0 && <>
          <div className="accueil-texte"><h1 ref={titre} tabIndex="-1">{NOM}</h1><p>Ouvrez votre article, lisez-le en trois phases, marquez l'essentiel et repartez avec votre fiche.</p></div>
          <div className="accueil-scene grand-logo"><Logo page="#fff" anime /></div>
        </>}
        {i === 1 && <>
          <div className="accueil-texte"><h1 ref={titre} tabIndex="-1">Un article, trois phases</h1>
            <ol className="trois">{DEMO.map((d, k) => <li key={d.id} className={`${d.id} ${k === n ? "ici" : ""}`}><b>{d.nom}</b><span>{d.texte}</span></li>)}</ol>
            <p className="precision">Une pause sépare chaque phase. Si l'article n'en vaut pas la peine, écartez-le.</p></div>
          <div className={`accueil-scene ${demo.id}`}><Article etape={demo.etape} avance={avance} /></div>
        </>}
        {i === 2 && <>
          <div className="accueil-texte"><h1 ref={titre} tabIndex="-1">À votre rythme, avec une fiche à la fin</h1>
            <div className="rythmes">
              <div><strong>{mmss(bas)}</strong><b>Pomodoro</b><span>Le temps descend, la pause arrive seule.</span></div>
              <div><strong>{mmss(haut)}</strong><b>Chrono</b><span>Le temps monte. « Étape suivante » passe à la suite.</span></div>
            </div>
            <p className="precision">Vous pouvez passer de l'un à l'autre en pleine phase. Chaque phrase surlignée peut rejoindre la fiche, avec son numéro de page.</p></div>
          <div className="accueil-scene"><Fiche /></div>
        </>}
        {i === 3 && <div className="accueil-texte reglages"><h1 ref={titre} tabIndex="-1">Réglez, puis lisez</h1>
          <div className="boite">
            <label className="reglage"><span>Votre nom sur le PDF</span><input id="accueil-nom" className="nom-pdf" autoComplete="name" value={r.lecteur} maxLength={60} onChange={(x) => regler("lecteur")(x.target.value)} /></label>
            {[["p1", "Survoler", 99], ["p2", "Lire", 99], ["p3", "Critiquer", 99], ["pause", "Pauses", 30]].map(([k, nom, max]) => <Compteur key={k} label={nom} v={r[k]} max={max} set={regler(k)} />)}
            <p>Tout reste modifiable dans les réglages. Vos articles et vos notes restent sur cet appareil.</p>
          </div></div>}
      </div>
      <div className="accueil-pied">
        <div className="points" aria-label={`Écran ${i + 1} sur 4`}>{[0, 1, 2, 3].map((k) => <button key={k} aria-label={`Écran ${k + 1}`} aria-current={k === i ? "step" : undefined} onClick={() => setI(k)} />)}</div>
        <span className="signature">{SIGNATURE}</span>
        <div className="actions">{i > 0 && <button className="second" onClick={() => setI(i - 1)}>Retour</button>}
          <button className="principal" onClick={() => (i < 3 ? setI(i + 1) : fermer())}>{i === 0 ? "Découvrir" : i < 3 ? "Suivant" : `Ouvrir ${NOM}`}</button></div>
      </div>
    </div>
  );
}

const Fiche = () => {
  const L = (y, w, c = "#A9B2BE", h = 6, x = 40) => <rect key={y + "-" + x} x={x} y={y} width={w} height={h} fill={c} rx="1" />;
  const S = (y, w, c) => <g key={y}><rect x="38" y={y + 5} width={w + 6} height="9" fill={c} /><rect x="42" y={y} width={w} height="9" fill="#1E2B3D" rx="1" />{L(y + 24, 316)}{L(y + 38, 300)}{L(y + 52, 190)}</g>;
  return (
    <div className="mini-fiche"><svg viewBox="0 0 400 566" aria-label="Exemple de fiche de lecture en PDF" role="img">
      <rect width="400" height="566" fill="#FBFCFD" /><rect width="400" height="38" fill="#1E2B3D" />
      <g transform="translate(36 9) scale(.036) translate(-256 -240)" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="46"><path d={PAGE} stroke="#fff" /><path d={ARC} stroke="#FD5051" /></g>
      {L(17, 70, "#fff", 5, 290)}{L(60, 280, "#1E2B3D", 14)}{L(80, 190, "#1E2B3D", 14)}{L(106, 160)}
      <rect x="40" y="126" width="320" height="34" fill="#F1F4F8" />{L(139, 44, "#1E2B3D", 8, 52)}{[0, 1, 2, 3, 4].map((k) => <circle key={k} cx={168 + k * 14} cy="143" r="4.5" fill={k < 4 ? "#FD5051" : "#CBD2DC"} />)}{L(139, 60, "#1E2B3D", 8, 280)}
      <rect x="38" y="178" width="312" height="17" fill="#FFD93B" /><rect x="38" y="198" width="230" height="17" fill="#FFD93B" />{L(183, 300, "#1E2B3D", 8, 44)}{L(203, 218, "#1E2B3D", 8, 44)}
      {S(236, 110, "#FFD93B")}{S(314, 124, "#8CEBC0")}{S(392, 96, "#FF9CC0")}
      {[["#FFD93B", 70], ["#8CEBC0", 150], ["#FF9CC0", 110]].map(([c, w], k) => <g key={c}>{L(478 + k * 18, 60, "#1E2B3D", 7)}{L(478 + k * 18, w, c, 8, 120)}</g>)}
    </svg></div>
  );
};
