import React, { useEffect, useRef, useState } from "react";
import { MARINE, NOM } from "./marque.js";

const VERS = ["mohamedbekamalick21", "gmail.com"].join("@");
const MOTS = ["", "Décevant", "Moyen", "Bien", "Très bien", "Excellent"];
// L'avis part de la messagerie de l'utilisateur, seulement s'il l'envoie lui-même
export default function Avis({ fermer, dire }) {
  const [note, setNote] = useState(0), [texte, setTexte] = useState(""), boite = useRef(null), fini = useRef("plus-tard");
  useEffect(() => { boite.current.showModal(); }, []);
  const objet = `${NOM} : avis ${note ? `${note}/5` : ""}`.trim(), corps = `Note : ${note ? `${note}/5, ${MOTS[note]}` : "non donnée"}\n\n${texte.trim() || "(sans commentaire)"}\n\nEnvoyé depuis ${NOM}`, c = encodeURIComponent;
  const pret = note > 0 || texte.trim(), parti = () => { fini.current = "fini"; dire("Votre message est prêt. Il ne reste qu'à l'envoyer. Merci !"); setTimeout(() => boite.current?.close(), 200); };
  const bloque = (e) => { if (!pret) { e.preventDefault(); dire("Donnez une note ou écrivez un mot."); } else parti(); };
  return (
    <dialog ref={boite} className="avis-boite" onClose={() => fermer(fini.current)}><div className="boite">
      <h2>{NOM} vous aide-t-il ?</h2>
      <div className="etoiles" role="radiogroup" aria-label="Votre note sur 5">{[1, 2, 3, 4, 5].map((n) => <button key={n} role="radio" aria-checked={note === n} aria-label={`${n} sur 5, ${MOTS[n]}`} onClick={() => setNote(n)}>
        <svg viewBox="0 0 24 24" width="40" height="40" stroke={MARINE} strokeWidth="1.4" strokeLinejoin="round" fill={n <= note ? "#FFD93B" : "#fff"}><path d="M12 2L15 8.600L22.200 9.400L16.900 14.300L18.400 21.400L12 17.800L5.600 21.400L7.100 14.300L1.800 9.400L9 8.600Z" /></svg></button>)}<span>{MOTS[note]}</span></div>
      <textarea id="avis-texte" rows="4" value={texte} maxLength={1500} onChange={(e) => setTexte(e.target.value)} placeholder="Ce qui vous aide, ce qui manque, ce qui gêne" aria-label="Votre avis" />
      <p>Votre avis part de votre propre messagerie. Vous le relisez, puis vous l'envoyez.</p>
      <div className="ecoutes"><a className="principal" href={`mailto:${VERS}?subject=${c(objet)}&body=${c(corps)}`} target={window.bureau ? "_blank" : undefined} onClick={bloque}>Ma messagerie</a>
        <a className="ecouter" href={`https://mail.google.com/mail/?view=cm&fs=1&to=${c(VERS)}&su=${c(objet)}&body=${c(corps)}`} target="_blank" rel="noopener noreferrer" onClick={bloque}>Gmail</a></div>
      <div className="avis-pied"><button onClick={() => boite.current.close()}>Plus tard</button><button onClick={() => { fini.current = "fini"; boite.current.close(); }}>Ne plus demander</button></div>
    </div></dialog>
  );
}
