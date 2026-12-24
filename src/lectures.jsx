import React, { useState } from "react";
import { simple } from "./mots.js";

// Où le mot a été trouvé : le titre, une note, un passage…
function fouiller(x, q) {
  if (!q) return "";
  const f = x.fiche || {}, champs = [x.titre, f.auteurs, f.source, f.annee, f.mots, f.idee, f.probleme, f.contribution, f.methode, f.resultats, f.limites, f.perspectives, f.these, f.piste, ...x.marques.flatMap((m) => [m.note, m.texte])];
  const mots = simple(q).split(" "), tout = champs.map(simple); if (!mots.every((m) => tout.some((t) => t.includes(m)))) return null;
  const k = tout.findIndex((t, i) => i && t.includes(mots[0])); if (k < 0 || tout[0].includes(mots[0])) return "";
  const t = champs[k].replace(/\s+/g, " "), a = Math.max(0, simple(t).indexOf(mots[0]) - 30); return `${a ? "…" : ""}${t.slice(a, a + 110)}${t.length > a + 110 ? "…" : ""}`;
}

// Mes lectures : les articles rangés sur cet appareil, à reprendre où on les a laissés
export default function Lectures({ boite, liste, etapes, ouvrir, jeter }) {
  const [sur, setSur] = useState(""), [q, setQ] = useState(""), vues = liste.map((x) => [x, fouiller(x, q)]).filter(([, e]) => e !== null);
  return <dialog ref={boite} className="confirme lectures" onClose={() => { setSur(""); setQ(""); }} onClick={(x) => x.target === boite.current && boite.current.close()}><div className="boite">
    <h2>Mes lectures</h2>
    <p>{liste.length ? "Gardées sur cet appareil seulement. Une lecture pas encore téléchargée n'est jamais effacée." : "Aucune lecture rangée pour l'instant."}</p>
    {liste.length > 1 && <input className="chercher-lectures" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un titre, un auteur, une note" aria-label="Chercher dans mes lectures" />}
    {q && !vues.length && <p>Aucune lecture ne contient ces mots.</p>}
    <ul>{vues.map(([x, extrait]) => { const n = x.marques.length; return <li key={x.id}>
      <div><b>{x.titre}</b><small>{new Date(x.quand).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}, {etapes[x.etape]?.toLowerCase()}, {n ? `${n} marque${n > 1 ? "s" : ""}` : "sans marque"}</small>
        {extrait && <small className="extrait-lecture">{extrait}</small>}
        {(x.aSauver?.fiche || x.aSauver?.pdf) && <small className="a-sauver">Pas encore téléchargée</small>}</div>
      {sur === x.id ? <span><button className="oui" onClick={() => { jeter(x); setSur(""); }}>Supprimer</button><button onClick={() => setSur("")}>Garder</button></span>
        : <span><button className="reprendre" onClick={() => ouvrir(x)}>Reprendre</button><button aria-label={`Retirer ${x.titre}`} onClick={() => setSur(x.id)}>Retirer</button></span>}
    </li>; })}</ul>
    <div className="ecoutes"><button className="ecouter" onClick={() => boite.current.close()}>Fermer</button></div></div></dialog>;
}
