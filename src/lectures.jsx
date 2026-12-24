import React, { useState } from "react";
import { simple } from "./mots.js";
import { lienDoi } from "./historique.js";

// Où le mot a été trouvé : le titre, une note, un passage…
function fouiller(x, q) {
  if (!q) return "";
  const f = x.fiche || {}, champs = [x.titre, f.auteurs, f.source, f.annee, f.mots, f.idee, f.probleme, f.contribution, f.methode, f.resultats, f.limites, f.perspectives, f.these, f.piste, ...x.marques.flatMap((m) => [m.note, m.texte])];
  const mots = simple(q).split(" "), tout = champs.map(simple); if (!mots.every((m) => tout.some((t) => t.includes(m)))) return null;
  const k = tout.findIndex((t, i) => i && t.includes(mots[0])); if (k < 0 || tout[0].includes(mots[0])) return "";
  const t = champs[k].replace(/\s+/g, " "), a = Math.max(0, simple(t).indexOf(mots[0]) - 30); return `${a ? "…" : ""}${t.slice(a, a + 110)}${t.length > a + 110 ? "…" : ""}`;
}

const jour = (t, o) => new Date(t).toLocaleDateString("fr-FR", o);
const enClair = (ms) => { const m = Math.round(ms / 60000); return m < 1 ? "moins d'une minute" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`; };
const nb = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;

function Historique({ traces, liste, ouverte, ouvrir, retirer, vider, q, sur, setSur }) {
  const mots = simple(q).split(" "), vues = traces.filter((x) => { const t = simple([x.titre, x.auteurs, x.source, x.annee, x.doi, x.etat, jour(x.quand, { month: "long", year: "numeric" })].join(" ")); return mots.every((m) => t.includes(m)); });
  let mois = ""; const temps = traces.reduce((n, x) => n + (x.temps || 0), 0);
  if (!traces.length) return <p className="vide">Rien pour l'instant. L'historique se remplit tout seul, dès que vous téléchargez une fiche de lecture ou un article annoté.</p>;
  return <>
    {q && !vues.length && <p>Aucun article ne contient ces mots.</p>}
    <ul className="traces">{vues.map((x) => {
      const m = jour(x.quand, { month: "long", year: "numeric" }), tete = m !== mois; mois = m;
      const l = liste.find((y) => y.id === x.lecture || (x.article && y.article === x.article)), la = ouverte && ouverte === x.lecture, lien = lienDoi(x.doi);
      return <React.Fragment key={x.id}>{tete && <li className="mois">{m}</li>}<li>
        <time dateTime={new Date(x.quand).toISOString()}><b>{jour(x.quand, { day: "numeric" })}</b>{jour(x.quand, { month: "short" })}</time>
        <div><b>{x.titre}</b>
          {(x.auteurs || x.source || x.annee) && <small>{[x.auteurs, x.source, x.annee].filter(Boolean).join(", ")}</small>}
          <small>{[x.etat, x.note > 0 && `pertinence ${x.note} sur 5`, x.temps > 0 && enClair(x.temps), x.marques > 0 && nb(x.marques, "marque")].filter(Boolean).join(", ")}</small>
          <p className="pris">{x.pris?.fiche && <i>Fiche</i>}{x.pris?.pdf && <i>Article annoté</i>}{lien && <a href={lien} target="_blank" rel="noopener noreferrer">Voir en ligne</a>}</p></div>
        {sur === x.id ? <span><button className="oui" onClick={() => { retirer(x); setSur(""); }}>Retirer</button><button onClick={() => setSur("")}>Garder</button></span>
          : <span>{la ? <em>Ouverte</em> : l && <button className="reprendre" onClick={() => ouvrir(l)}>Rouvrir</button>}<button aria-label={`Retirer ${x.titre} de l'historique`} onClick={() => setSur(x.id)}>Retirer</button></span>}
      </li></React.Fragment>; })}</ul>
    <div className="pied-traces"><span>{nb(traces.length, "article")}{temps >= 60000 && `, ${enClair(temps)} de lecture`}</span>
      {sur === "tout" ? <span><button className="oui" onClick={() => { vider(); setSur(""); }}>Effacer pour de bon</button><button onClick={() => setSur("")}>Garder</button></span> : <button onClick={() => setSur("tout")}>Tout effacer</button>}</div>
  </>;
}

// Mes lectures : les articles rangés sur cet appareil, à reprendre où on les a laissés
export default function Lectures({ boite, liste, etapes, ouvrir, jeter, volet, setVolet, traces, ouverte, retirer, vider }) {
  const [sur, setSur] = useState(""), [q, setQ] = useState(""), vues = liste.map((x) => [x, fouiller(x, q)]).filter(([, e]) => e !== null);
  const hist = volet === "historique", aller = (v) => { setVolet(v); setSur(""); setQ(""); };
  return <dialog ref={boite} className="confirme lectures" onClose={() => { setSur(""); setQ(""); }} onClick={(x) => x.target === boite.current && boite.current.close()}><div className="boite">
    <h2>{hist ? "Historique" : "Mes lectures"}</h2>
    <div className="volets" role="tablist" onKeyDown={(e) => { if (!/^Arrow(Left|Right)$/.test(e.key)) return; aller(hist ? "lectures" : "historique"); (e.currentTarget.querySelector("[aria-selected=false]")).focus(); }}>{[["lectures", "Mes lectures", liste.length], ["historique", "Historique", traces.length]].map(([k, n, c]) => <button key={k} role="tab" tabIndex={volet === k ? 0 : -1} aria-selected={volet === k} onClick={() => aller(k)}>{n}{c > 0 && <small>{c}</small>}</button>)}</div>
    <p>{hist ? "Les articles dont vous avez téléchargé la fiche ou la version annotée. Visible dans ce navigateur seulement." : liste.length ? "Gardées sur cet appareil seulement. Une lecture pas encore téléchargée n'est jamais effacée." : "Aucune lecture rangée pour l'instant."}</p>
    {(hist ? traces : liste).length > 1 && <input className="chercher-lectures" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={hist ? "Chercher un titre, un auteur, un mois" : "Chercher un titre, un auteur, une note"} aria-label={hist ? "Chercher dans l'historique" : "Chercher dans mes lectures"} />}
    {hist ? <Historique {...{ traces, liste, ouverte, ouvrir, retirer, vider, q, sur, setSur }} /> : <>{q && !vues.length && <p>Aucune lecture ne contient ces mots.</p>}
    <ul>{vues.map(([x, extrait]) => { const n = x.marques.length; return <li key={x.id}>
      <div><b>{x.titre}</b><small>{new Date(x.quand).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}, {etapes[x.etape]?.toLowerCase()}, {n ? `${n} marque${n > 1 ? "s" : ""}` : "sans marque"}</small>
        {extrait && <small className="extrait-lecture">{extrait}</small>}
        {(x.aSauver?.fiche || x.aSauver?.pdf) && <small className="a-sauver">Pas encore téléchargée</small>}</div>
      {sur === x.id ? <span><button className="oui" onClick={() => { jeter(x); setSur(""); }}>Supprimer</button><button onClick={() => setSur("")}>Garder</button></span>
        : <span><button className="reprendre" onClick={() => ouvrir(x)}>Reprendre</button><button aria-label={`Retirer ${x.titre}`} onClick={() => setSur(x.id)}>Retirer</button></span>}
    </li>; })}</ul></>}
    <div className="ecoutes"><button className="ecouter" onClick={() => boite.current.close()}>Fermer</button></div></div></dialog>;
}
