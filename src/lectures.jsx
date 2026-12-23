import React, { useState } from "react";

// Mes lectures : les articles rangés sur cet appareil, à reprendre où on les a laissés
export default function Lectures({ boite, liste, etapes, ouvrir, jeter }) {
  const [sur, setSur] = useState("");
  return <dialog ref={boite} className="confirme lectures" onClose={() => setSur("")} onClick={(x) => x.target === boite.current && boite.current.close()}><div className="boite">
    <h2>Mes lectures</h2>
    <p>{liste.length ? "Gardées sur cet appareil seulement. Une lecture pas encore téléchargée n'est jamais effacée." : "Aucune lecture rangée pour l'instant."}</p>
    <ul>{liste.map((x) => { const n = x.marques.length; return <li key={x.id}>
      <div><b>{x.titre}</b><small>{new Date(x.quand).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}, {etapes[x.etape]?.toLowerCase()}, {n ? `${n} marque${n > 1 ? "s" : ""}` : "sans marque"}</small>
        {(x.aSauver?.fiche || x.aSauver?.pdf) && <small className="a-sauver">Pas encore téléchargée</small>}</div>
      {sur === x.id ? <span><button className="oui" onClick={() => { jeter(x); setSur(""); }}>Supprimer</button><button onClick={() => setSur("")}>Garder</button></span>
        : <span><button className="reprendre" onClick={() => ouvrir(x)}>Reprendre</button><button aria-label={`Retirer ${x.titre}`} onClick={() => setSur(x.id)}>Retirer</button></span>}
    </li>; })}</ul>
    <div className="ecoutes"><button className="ecouter" onClick={() => boite.current.close()}>Fermer</button></div></div></dialog>;
}
