# PoFiMa

Lire un article scientifique en trois phases (survoler, lire, critiquer), au rythme d'un Pomodoro ou d'un chrono, et repartir avec une fiche de lecture et l'article annoté en PDF.

Le temps peut se masquer d'un clic, pour lire sans pression : le minuteur continue.

- Ouvrir un article : fichier PDF, lien ou DOI (en accès libre)
- Surligner, poser des marqueurs, écrire des notes, envoyer un passage dans la bonne section de la fiche
- Conseils de lecture pour chaque phase, pauses illustrées, sons de concentration
- Deux PDF à la fin : la fiche de lecture et l'article annoté

**Site : https://pofima.pages.dev** (version 2.13)

© 2026 Malick MOHAMED BEKA. Tous droits réservés.

## Le site

```
npm ci
npm run build
```

Le site est fabriqué dans `dist/`. Il n'a pas de base de données : les articles et les notes restent sur l'appareil du lecteur. Une seule fonction tourne en ligne, `functions/api/article.js` : elle va chercher le PDF en accès libre d'un lien ou d'un DOI, et ne garde ni l'article ni le lien. Elle accepte 60 demandes par adresse et par tranche de dix minutes ; pour cela, un simple compteur par adresse reste au plus dix minutes en mémoire et dans le cache de Cloudflare.

### Mise en ligne

Le site est hébergé par Cloudflare Pages. Chaque envoi sur la branche `main` le met à jour (commande `npm run build`, dossier `dist`).

## Le programme Windows

Mis de côté pour l'instant : seul le site est tenu à jour et proposé aux lecteurs. Le code reste ici, et ces commandes servent à le fabriquer :

```
npm i --no-save @electron/packager
npm run windows
```

Le programme arrive dans `windows/sortie/PoFiMa`. Avec [NSIS](https://nsis.sourceforge.io) installé, l'installateur arrive dans `windows/installation`.

## Organisation

| Dossier | Contenu |
|---|---|
| `src/app.jsx` | Minuteur, phases, réglages, fiche |
| `src/accueil.jsx` | Présentation du premier lancement |
| `src/lecture.jsx`, `src/lecteur.js` | Lecture du PDF, marques, article annoté |
| `src/recherche.jsx`, `src/mots.js` | Recherche de mots dans l'article |
| `src/marqueurs.js` | Dessins et couleurs des marqueurs |
| `functions/api/article.js`, `src/trouver-article.mjs` | Recherche du PDF en accès libre |
| `src/pauses.jsx`, `src/scenes.js` | Pauses : scènes réalistes calculées par la carte graphique, dessins en secours |
| `src/ambiances.js`, `src/flux.js` | Ambiances, récitations, son personnel |
| `src/lectures.jsx`, `src/historique.js` | « Mes lectures » : articles rangés sur l'appareil. « Historique » : une ligne par article téléchargé, dans le navigateur seulement |
| `src/conseils.jsx`, `src/guide.jsx` | Conseils de lecture, visite guidée |
| `src/fiche-pdf.js` | Mise en page de la fiche |
| `src/avis.jsx` | Donner son avis |
| `src/marque.js` | Nom, logo, couleurs |
| `public/` | Page, icônes, règles de sécurité, mode hors ligne |
| `windows/` | Programme et installateur Windows, mis de côté |

## Crédits

- Tic-tac : cmorris035, [Freesound 202932](https://freesound.org/people/cmorris035/sounds/202932/), CC0
- Ambiances (raccourcies et adaptées) : train, SDLx, CC BY 3.0 ; bateau, Falcet, CC0 ; pluie, alex36917 ; orage, digifishmusic ; vagues, Luftrum, [Freesound](https://freesound.org), CC BY ; ruisseau, gluckose ; forêt, kvgarlic ; vent, felix.blume, CC0 ; feu, ezwa ; nuit, Lisa Redfern ; café, stephan, [SoundBible](https://soundbible.com), domaine public. Sélection du projet [Blanket](https://github.com/rafaelmardojai/blanket)
- Oiseaux : projet [Moodist](https://github.com/remvze/moodist), licence Pixabay ou CC0
- Lecture et écriture des PDF : PDF.js (Apache 2.0) et pdf-lib (MIT) ; fiche : jsPDF (MIT) ; interface : React (MIT)
- Récitations du Coran : Mishary Alafasy et Abdul Basit Abdus Samad, lues depuis [Islamic Network](https://alquran.cloud) ; Mohammed Ayyub, Maher Al Muaiqly, Abdurrahman As-Sudais et Yasser Al Dossari, lues depuis [MP3Quran](https://mp3quran.net) ; pour un usage personnel et éducatif. Les enregistrements restent la propriété des récitateurs
- Polices : Archivo et IBM Plex Sans, SIL Open Font License
- Références : [Crossref](https://www.crossref.org), interrogé seulement quand on cherche une référence ou qu'on colle un DOI ; accès libre : [OpenAlex](https://openalex.org)
- Conseils de lecture inspirés de S. Keshav, « How to Read a Paper », 2007
