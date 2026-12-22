# PoFiMa

Lire un article scientifique en trois phases (survoler, lire, critiquer), au rythme d'un Pomodoro ou d'un chrono, et repartir avec une fiche de lecture en PDF.

© 2026 Malick MOHAMED BEKA. Tous droits réservés.

## Le site

```
npm ci
npm run build
```

Le site est fabriqué dans `dist/`. Il n'a ni serveur ni base de données : les notes restent sur l'appareil du lecteur.

### Mise en ligne avec Cloudflare

Cloudflare, **Workers & Pages**, **Create application**, **GitHub**, dépôt `PoFiMa` :

| Réglage | Valeur |
|---|---|
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |

Chaque envoi sur la branche `main` met le site à jour.

## Le programme Windows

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
| `src/fiche-pdf.js` | Mise en page du PDF |
| `src/marque.js` | Nom, logo, couleurs |
| `public/` | Page, icônes, règles de sécurité, mode hors ligne |
| `windows/` | Programme et installateur Windows |

## Crédits

- Tic-tac : cmorris035, [Freesound 202932](https://freesound.org/people/cmorris035/sounds/202932/), CC0
- Polices : Archivo et IBM Plex Sans, SIL Open Font License
- Références : [Crossref](https://www.crossref.org), interrogé seulement quand on clique sur « Remplir »
