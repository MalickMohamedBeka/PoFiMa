import React, { useState } from "react";

// Conseils de lecture, phase par phase. Méthode des trois passes : S. Keshav, « How to Read a Paper », 2007.
const CONSEILS = {
  p1: { nom: "Survoler", but: "Décider si l'article mérite votre temps.", faire: [
    ["Titre, résumé, introduction", "Cherchez la question posée et la réponse annoncée."],
    ["Intertitres, sans le détail", "Ils donnent le plan du raisonnement."],
    ["Conclusion", "Comparez-la au résumé : disent-ils la même chose ?"],
    ["Figures et bibliographie", "Repérez la figure principale et les travaux que vous connaissez déjà."],
  ], verifier: "Vous savez dire de quel type d'article il s'agit, à quels travaux il se rattache, ce qu'il apporte, s'il est clair et si ses hypothèses tiennent.", geste: "Envoyez une phrase dans « Problème » et une dans « Contribution »." },
  p2: { nom: "Lire", but: "Comprendre ce qui a été fait et ce qui a été trouvé.", faire: [
    ["Commencez par les figures", "Axes, unités, barres d'erreur, taille de l'échantillon. Le texte vient après."],
    ["Reformulez chaque section", "Une phrase, avec vos mots. Si elle ne vient pas, relisez."],
    ["Passez les preuves et les détails", "Notez-les « À éclaircir » et continuez."],
    ["Séparez résultat et interprétation", "Ce qui est mesuré d'un côté, ce que les auteurs en disent de l'autre."],
  ], verifier: "Vous pouvez expliquer l'article à un collègue, chiffres principaux à l'appui.", geste: "Remplissez « Méthode » et « Résultats », et posez « À suivre » sur les références à lire." },
  p3: { nom: "Critiquer", but: "Juger la solidité, puis décider ce que vous en gardez.", faire: [
    ["Refaites le travail en pensée", "Avec les mêmes hypothèses, auriez-vous choisi la même méthode ?"],
    ["Cherchez ce qui manque", "Groupe témoin, comparaison à l'existant, cas d'échec, données partagées."],
    ["Testez la conclusion", "Va-t-elle plus loin que les données ?"],
    ["Reliez à votre sujet", "Ce que vous reprenez, ce que vous contestez, ce que vous citerez."],
  ], verifier: "Vous pouvez citer un point fort, une faiblesse et un usage précis pour votre travail.", geste: "Posez un garde-fou sur ce qui vous gêne, puis remplissez « Limites » et « Intérêt pour la thèse »." },
};
const SELON = {
  "Article": "Vérifiez le lien entre la question, la méthode et la conclusion.",
  "Article de synthèse": "Regardez comment les études ont été cherchées et choisies : c'est là que se cachent les biais.",
  "Conférence": "Le format est court : cherchez une version plus complète en revue.",
  "Thèse": "Lisez l'introduction et la conclusion générales, puis le seul chapitre utile.",
  "Livre ou chapitre": "Partez du sommaire et de l'index, pas de la première page.",
};

export default function Conseils({ phase, type, fermer }) {
  const [p, setP] = useState(phase), c = CONSEILS[p];
  return <div className="panneau-sons conseils" tabIndex="-1" role="dialog" aria-label="Conseils de lecture">
    <div className="sons-tete"><h2>Bien lire un article</h2></div>
    <div className="conseils-choix" role="tablist">{Object.entries(CONSEILS).map(([k, x]) => <button key={k} role="tab" className={`t-${k}`} aria-selected={k === p} onClick={() => setP(k)}>{x.nom}</button>)}</div>
    <p className="conseils-but">{c.but}</p>
    <ol>{c.faire.map(([a, b]) => <li key={a}><b>{a}</b><span>{b}</span></li>)}</ol>
    <p><b>C'est réussi si :</b> {c.verifier[0].toLowerCase() + c.verifier.slice(1)}</p>
    <p className="conseils-geste"><b>Dans PoFiMa :</b> {c.geste}</p>
    {SELON[type] && <p><b>{type} :</b> {SELON[type][0].toLowerCase() + SELON[type].slice(1)}</p>}
    <div className="ecoutes"><button className="ecouter plein" onClick={fermer}>J'ai compris</button></div>
    <small>D'après la lecture en trois passes de S. Keshav, « How to Read a Paper », 2007.</small>
  </div>;
}
