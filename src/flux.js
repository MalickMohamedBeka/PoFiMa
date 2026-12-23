// Sons longs (récitations, fichier personnel) : lus au fil de l'eau par le navigateur, jamais chargés en entier en mémoire
export const SOURATES = { 1: "Al-Fatiha", 18: "Al-Kahf", 19: "Maryam", 36: "Ya-Sin", 55: "Ar-Rahman", 56: "Al-Waqi'a", 67: "Al-Mulk", 78: "An-Naba" };
export const RECITATEURS = { alafasy: "Mishary Alafasy", abdulbasitmurattal: "Abdul Basit Abdus Samad" };
export const recitation = (n, voix) => `https://cdn.islamic.network/quran/audio-surah/128/ar.${voix in RECITATEURS ? voix : "alafasy"}/${n in SOURATES ? n : 55}.mp3`;
let el = null, source = "", minuterie = 0, voulu = false, erreur = () => {}; const places = {};
const fondre = (but, fin) => { clearInterval(minuterie); minuterie = setInterval(() => { const d = but - el.volume; if (Math.abs(d) < 0.04) { el.volume = but; clearInterval(minuterie); fin?.(); } else el.volume += d * 0.25; }, 40); };
const taire = () => { if (!el) return; if (source) places[source] = el.currentTime; el.pause(); };
export function jouerFlux(src, volume, surErreur) {
  erreur = surErreur || erreur; voulu = !!src;
  if (!src) { if (el && !el.paused) fondre(0, taire); return; }
  if (!el) { el = new Audio(); el.preload = "none"; el.loop = true; el.addEventListener("error", () => { if (voulu && el.getAttribute("src")) erreur(); }); }
  if (source !== src) { taire(); clearInterval(minuterie); source = src; el.src = src; el.volume = 0; const t = places[src]; if (t) el.addEventListener("loadedmetadata", () => { if (source === src) el.currentTime = t; }, { once: true }); }
  if (el.paused) el.play().catch((x) => { if (x.name === "NotAllowedError") voulu = false; });
  fondre(volume);
}
