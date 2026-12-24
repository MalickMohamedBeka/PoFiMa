// Règle : chaque marqueur garde sa forme et sa couleur d'icône. Le passage qu'il marque prend une teinte à part, REPERE, absente des surligneurs, des sections et des icônes.
// Marqueurs dessinés sur une grille de 24 : forme pleine, trait, ou glyphe plein.
// Les mêmes tracés servent à l'écran et dans le PDF exporté.
const ROND = "M12 2C17.52 2 22 6.48 22 12C22 17.52 17.52 22 12 22C6.48 22 2 17.52 2 12C2 6.48 6.48 2 12 2Z";
export const MARQUEURS = {
  etoile: { nom: "Passage clé", couleur: "#FFD93B", forme: "M12 2L15 8.6L22.2 9.4L16.9 14.3L18.4 21.4L12 17.8L5.6 21.4L7.1 14.3L1.8 9.4L9 8.6Z" },
  garde: { nom: "Garde-fou", couleur: "#FF9F43", forme: "M12 2.5L22.8 21H1.2Z", trait: "M12 9.2L12 14.4M12 17.6L12 17.7" },
  question: { nom: "À éclaircir", couleur: "#7CC4FF", forme: ROND, trait: "M9 9.6C9 6.2 15 6.2 15 9.6C15 11.8 12 11.8 12 14M12 17.2L12 17.3" },
  citer: { nom: "À citer", couleur: "#C9A7FF", forme: ROND, plein: "M6.5 16L6.5 12C6.5 9.6 7.8 8.2 10.4 8L10.4 9.8C9.3 10 8.8 10.7 8.8 12L10.6 12L10.6 16ZM13.2 16L13.2 12C13.2 9.6 14.5 8.2 17.1 8L17.1 9.8C16 10 15.5 10.7 15.5 12L17.3 12L17.3 16Z" },
  suivre: { nom: "À suivre", couleur: "#FFFFFF", forme: ROND, trait: "M8.2 15.8L15.8 8.2M9.6 8.2L15.8 8.2L15.8 14.4" },
};
// Surlignage libre : aplat vif, comme un feutre. Aucune de ces couleurs ne doit approcher celle d'une icône de marqueur.
export const COULEURS = { "#F4FF1F": "Jaune citron", "#DE5CF5": "Magenta", "#FF6460": "Rouge", "#FF6FB5": "Rose", "#9A78E0": "Violet", "#2F94FF": "Bleu", "#14DCC4": "Turquoise", "#35C04E": "Vert", "#8EE000": "Anis", "#A98350": "Brun" };
export const FEUTRES = { p1: "#F4FF1F", p2: "#35C04E", p3: "#FF6FB5" }; // couleur par défaut du surlignage libre, selon la phase
// Couleurs d'avant la 2.12, trop proches des icônes : les surlignages déjà faits prennent la nouvelle
const ANCIENNES = { "#FFE500": "#F4FF1F", "#FFA31A": "#DE5CF5", "#FF6B5E": "#FF6460", "#FF7AD1": "#FF6FB5", "#B98CFF": "#9A78E0", "#5FA8FF": "#2F94FF", "#2FDDE8": "#14DCC4", "#3FD97A": "#35C04E", "#B8E600": "#8EE000", "#C99A62": "#A98350" };
// Passage envoyé dans une section de la fiche : fond pâle et souligné franc, une couleur par section
export const TEINTES_SECTION = { probleme: { fond: "#FFDDB5", trait: "#C2570C" }, contribution: { fond: "#EBD2FA", trait: "#7E22CE" }, methode: { fond: "#BDECEF", trait: "#0E7490" }, resultats: { fond: "#CDEFC3", trait: "#15803D" }, limites: { fond: "#FFD0D8", trait: "#BE123C" }, perspectives: { fond: "#C8D9FF", trait: "#1D4ED8" }, these: { fond: "#E3DDA6", trait: "#6B5D00" }, piste: { fond: "#CDBDB5", trait: "#601854" } };
export const REPERE = "#60A8B0"; // bleu pétrole : la couleur la plus éloignée de toutes les autres (mesurée en OKLab)
// Couleur de fond d'un passage
export const teinte = (m) => TEINTES_SECTION[m.section]?.fond || ANCIENNES[m.couleur] || m.couleur || (m.marque ? REPERE : FEUTRES[m.phase]);
export const trait = (m) => TEINTES_SECTION[m.section]?.trait || null; // couleur du souligné, seulement pour une section
// Marqueur posé sur une figure ou une page scannée : un cadre, pour ne pas couvrir l'image
export const encadre = (m) => !m.texte && !!m.marque && !m.couleur && !m.section;
