import React, { useEffect, useRef, useState } from "react";
import { Trace, T } from "./lecture.jsx";

// Barre de recherche, toujours visible au-dessus de l'article : Entrée va au suivant, Maj+Entrée au précédent, Échap efface
export default function Recherche({ doc, moteurPdf, page, montrer, fermer, dire }) {
  const [q, setQ] = useState(""), [liste, setListe] = useState([]), [i, setI] = useState(0), [etat, setEtat] = useState(""), champ = useRef(null), depart = useRef(page);
  useEffect(() => {
    if (q.trim().length < 2) { setListe([]); setEtat(""); return; }
    let mort = false; const t = setTimeout(async () => {
      setEtat("encours");
      const r = await moteurPdf.chercher(doc, q, () => mort).catch((x) => { console.warn(x); return { trouves: [], texte: true, panne: true }; }); if (mort || !r) return;
      setListe(r.trouves); setEtat(r.panne ? "panne" : r.texte ? "fini" : "image"); const k = r.trouves.findIndex((x) => x.page >= depart.current); setI(Math.max(0, k));
    }, 220);
    return () => { mort = true; clearTimeout(t); };
  }, [q, doc]);
  useEffect(() => { montrer(liste, i); }, [liste, i]);
  useEffect(() => () => montrer([], 0), []);
  const aller = (d) => { if (liste.length) { const k = (i + d + liste.length) % liste.length; depart.current = liste[k].page; setI(k); } };
  const effacer = () => { setQ(""); fermer(); };
  return <form className="recherche" role="search" onSubmit={(e) => { e.preventDefault(); aller(1); }} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); effacer(); } if (e.key === "Enter" && e.shiftKey) { e.preventDefault(); aller(-1); } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") { e.preventDefault(); champ.current.select(); } }}>
    <Trace d={T.chercher} /><input ref={champ} id="recherche-article" value={q} onChange={(e) => { depart.current = page; dire(""); setQ(e.target.value); }} placeholder="Chercher dans l'article" aria-label="Chercher dans l'article" enterKeyHint="search" autoComplete="off" />
    <span role="status">{etat === "image" ? "Page scannée, pas de texte" : etat === "panne" ? "Recherche impossible" : etat === "encours" && !liste.length ? "Recherche…" : etat ? (liste.length ? `${i + 1} / ${liste.length}${liste.length >= 500 ? "+" : ""}` : "Aucun résultat") : ""}</span>
    {q && <>
    <button type="button" aria-label="Résultat précédent" title="Précédent (Maj+Entrée)" disabled={!liste.length} onClick={() => aller(-1)}><Trace d="M6 15l6-6 6 6" /></button>
    <button type="button" aria-label="Résultat suivant" title="Suivant (Entrée)" disabled={!liste.length} onClick={() => aller(1)}><Trace d="M6 9l6 6 6-6" /></button>
    <button type="button" aria-label="Effacer la recherche" title="Effacer (Échap)" onClick={effacer}><Trace d="M6 6l12 12M18 6L6 18" /></button>
    </>}
  </form>;
}
