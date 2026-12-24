import { simple } from "./mots.js";

// Historique : une ligne par article téléchargé (fiche ou article annoté), dans ce navigateur seulement.
// Base à part : un onglet resté sur une version plus ancienne continue d'écrire dans « pofima » sans être bloqué.
const base = () => new Promise((ok, non) => { const q = indexedDB.open("pofima-historique", 1); q.onupgradeneeded = () => q.result.createObjectStore("articles", { keyPath: "id" }); q.onsuccess = () => { q.result.onversionchange = () => q.result.close(); ok(q.result); }; q.onerror = () => non(q.error); });
const faire = async (mode, f) => { const b = await base(); return new Promise((ok, non) => { const t = b.transaction("articles", mode), q = f(t.objectStore("articles")); t.oncomplete = () => { ok(q?.result); b.close(); }; t.onerror = t.onabort = () => { non(t.error); b.close(); }; }); };

const doiNu = (x) => String(x || "").trim().toLowerCase().replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/, "");
// Le même article peut revenir par une autre lecture, un autre fichier ou sans DOI
function pareil(liste, x) {
  const d = doiNu(x.doi), t = simple(x.titre), libre = (y) => !d || !doiNu(y.doi) || doiNu(y.doi) === d;
  return liste.find((y) => y.lecture === x.lecture) || (d && liste.find((y) => doiNu(y.doi) === d)) || (x.article && liste.find((y) => y.article === x.article && libre(y)))
    || (t.length > 14 && liste.find((y) => simple(y.titre) === t && libre(y)));
}
// Lecture et écriture dans la même opération : deux onglets ne peuvent pas s'effacer l'un l'autre
export const noterTrace = (x, quoi) => faire("readwrite", (s) => { s.getAll().onsuccess = (e) => {
  const avant = pareil(e.target.result, x), quand = Date.now();
  s.put({ ...avant, ...x, id: avant?.id || x.lecture, premiere: avant?.premiere || quand, quand, pris: { ...avant?.pris, [quoi]: quand } });
}; });
export const lireTraces = async () => ((await faire("readonly", (s) => s.getAll())) || []).sort((a, b) => b.quand - a.quand);
export const retirerTrace = (id) => faire("readwrite", (s) => { s.delete(id); });
export const viderTraces = () => faire("readwrite", (s) => { s.clear(); });
export const lienDoi = (x) => (/^10\.\d{4,9}\/\S+$/.test(doiNu(x)) ? `https://doi.org/${encodeURI(doiNu(x))}` : "");
