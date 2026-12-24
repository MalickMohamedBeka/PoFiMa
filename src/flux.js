// Sons longs (récitations, fichier personnel) : lus au fil de l'eau par le navigateur, jamais chargés en entier en mémoire
export const SOURATES = Object.fromEntries("Al-Fatiha|Al-Baqara|Ali 'Imran|An-Nisa|Al-Ma'ida|Al-An'am|Al-A'raf|Al-Anfal|At-Tawba|Yunus|Hud|Yusuf|Ar-Ra'd|Ibrahim|Al-Hijr|An-Nahl|Al-Isra|Al-Kahf|Maryam|Ta-Ha|Al-Anbiya|Al-Hajj|Al-Mu'minun|An-Nur|Al-Furqan|Ash-Shu'ara|An-Naml|Al-Qasas|Al-'Ankabut|Ar-Rum|Luqman|As-Sajda|Al-Ahzab|Saba|Fatir|Ya-Sin|As-Saffat|Sad|Az-Zumar|Ghafir|Fussilat|Ash-Shura|Az-Zukhruf|Ad-Dukhan|Al-Jathiya|Al-Ahqaf|Muhammad|Al-Fath|Al-Hujurat|Qaf|Adh-Dhariyat|At-Tur|An-Najm|Al-Qamar|Ar-Rahman|Al-Waqi'a|Al-Hadid|Al-Mujadila|Al-Hashr|Al-Mumtahana|As-Saff|Al-Jumu'a|Al-Munafiqun|At-Taghabun|At-Talaq|At-Tahrim|Al-Mulk|Al-Qalam|Al-Haqqa|Al-Ma'arij|Nuh|Al-Jinn|Al-Muzzammil|Al-Muddaththir|Al-Qiyama|Al-Insan|Al-Mursalat|An-Naba|An-Nazi'at|'Abasa|At-Takwir|Al-Infitar|Al-Mutaffifin|Al-Inshiqaq|Al-Buruj|At-Tariq|Al-A'la|Al-Ghashiya|Al-Fajr|Al-Balad|Ash-Shams|Al-Layl|Ad-Duha|Ash-Sharh|At-Tin|Al-'Alaq|Al-Qadr|Al-Bayyina|Az-Zalzala|Al-'Adiyat|Al-Qari'a|At-Takathur|Al-'Asr|Al-Humaza|Al-Fil|Quraysh|Al-Ma'un|Al-Kawthar|Al-Kafirun|An-Nasr|Al-Masad|Al-Ikhlas|Al-Falaq|An-Nas".split("|").map((n, i) => [i + 1, n]));
export const SOUVENT = [1, 18, 19, 36, 55, 56, 67, 78];
const ISLAMIC = (voix) => (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.${voix}/${n}.mp3`, MP3QURAN = (voix) => (n) => `https://cdn.mp3quran.net/audio/${voix}/r1/${String(n).padStart(3, "0")}.mp3`;
const VOIX = {
  alafasy: ["Mishary Alafasy", ISLAMIC("alafasy")], abdulbasitmurattal: ["Abdul Basit Abdus Samad", ISLAMIC("abdulbasitmurattal")], muhammadayyub: ["Mohammed Ayyub", MP3QURAN("muhammad-ayyub")],
  muaiqly: ["Maher Al Muaiqly", MP3QURAN("maher-muaiqly")], sudais: ["Abdurrahman As-Sudais", MP3QURAN("abdulrahman-sudais")], dossari: ["Yasser Al Dossari", MP3QURAN("yasser-dosari")],
};
export const RECITATEURS = Object.fromEntries(Object.entries(VOIX).map(([k, v]) => [k, v[0]]));
export const recitation = (n, voix) => (VOIX[voix] || VOIX.alafasy)[1](n in SOURATES ? n : 55);
let el = null, source = "", minuterie = 0, voulu = false, erreur = () => {}, dernier = ""; const places = {}, suivis = new Set();
// Ce qui joue vraiment, et non ce qui a été demandé : affiché dans le panneau des sons
const dire = (etat) => { const x = { etat, t: Math.floor(el?.currentTime || 0), d: Math.floor(Number.isFinite(el?.duration) ? el.duration : 0) }, cle = JSON.stringify(x); if (cle !== dernier) { dernier = cle; suivis.forEach((f) => f(x)); } };
export const suivreFlux = (f) => { suivis.add(f); if (dernier) f(JSON.parse(dernier)); return () => suivis.delete(f); };
const fondre = (but, fin) => { clearInterval(minuterie); minuterie = setInterval(() => { const d = but - el.volume; const v = el.volume; if (Math.abs(d) >= 0.04) el.volume = v + d * 0.25; if (Math.abs(d) < 0.04 || el.volume === v) { el.volume = but; clearInterval(minuterie); fin?.(); } }, 40); }; // iPhone : le volume ne se règle pas, on coupe tout de suite
const taire = () => { if (!el) return; if (source) places[source] = el.currentTime; el.pause(); };
const lancer = () => el.play().catch((x) => {
  if (x.name !== "NotAllowedError") return; // le navigateur attend un geste : on repart au prochain clic
  dire("attente"); const f = () => { for (const k of ["pointerdown", "keydown"]) removeEventListener(k, f, true); if (voulu && el.paused) lancer(); };
  for (const k of ["pointerdown", "keydown"]) addEventListener(k, f, true);
});
/* La boucle ne dépend pas de la mémoire du navigateur : une longue sourate est redemandée au serveur quand elle finit.
   Fin, coupure du réseau ou blocage : on repart, avec des essais de plus en plus espacés. */
let essais = 0, reprise = 0, vu = 0, bloque = 0;
const recharger = (place) => { const src = source; places[src] = place; el.src = src; caler(src); lancer(); };
const caler = (src) => { const t = places[src]; if (t) el.addEventListener("loadedmetadata", () => { if (source === src && t < el.duration - 1) el.currentTime = t; }, { once: true }); };
const secourir = (place) => {
  if (!voulu || reprise) return; if (source.startsWith("blob:")) { dire("illisible"); return erreur(); } // fichier personnel : réessayer n'y changerait rien
  places[source] = place; dire(essais ? "coupe" : "charge"); if (essais === 1) erreur();
  reprise = setTimeout(() => { reprise = 0; if (voulu) recharger(place); }, Math.min(30000, 600 * 2 ** essais++));
};
const boucler = () => { if (!voulu) return; places[source] = 0; if (!el.seekable.length || !el.seekable.end(0)) return recharger(0); el.currentTime = 0; lancer(); setTimeout(() => { if (voulu && !reprise && (el.ended || (el.paused && !el.currentTime))) recharger(0); }, 2500); };
// Connexion trop lente : plutôt qu'un son haché, une seule attente, le temps de prendre 15 secondes d'avance
let reserve = 0;
const avance = () => { for (let i = 0; i < el.buffered.length; i++) if (el.buffered.start(i) <= el.currentTime + 0.3 && el.buffered.end(i) >= el.currentTime) return { s: el.buffered.end(i) - el.currentTime, bout: el.buffered.end(i) >= el.duration - 0.5 }; return { s: 0 }; };
const patienter = () => {
  if (!voulu || reserve || reprise || el.ended || !el.currentTime || el.seeking) return;
  dire("charge"); el.pause(); const debut = Date.now(); let avant = -1, fige = 0;
  reserve = setInterval(() => {
    const { s, bout } = avance(); fige = s > avant + 0.05 ? 0 : fige + 1; avant = s; // le navigateur ne remplit plus : inutile d'attendre davantage
    if (!voulu) return finirReserve(); if (s >= 15 || bout || (s > 1 && fige >= 6) || Date.now() - debut > 40000) { finirReserve(); lancer(); }
  }, 500);
};
const finirReserve = () => { clearInterval(reserve); reserve = 0; };
const veiller = () => { // le son devrait avancer : bloqué plus de 10 secondes, on le recharge au même endroit
  if (!voulu || el.paused || reprise) { bloque = 0; return; }
  if (el.currentTime !== vu) { vu = el.currentTime; bloque = 0; if (vu > 2) essais = 0; return; }
  if (++bloque >= 5) { bloque = 0; const reste = el.duration - vu; secourir(reste < 3 ? 0 : vu); }
};
export function jouerFlux(src, volume, surErreur, net) {
  erreur = surErreur || erreur; voulu = !!src;
  if (!src) { finirReserve(); clearTimeout(reprise); reprise = essais = bloque = 0; dire(""); if (el && !el.paused) document.hidden || net ? (clearInterval(minuterie), taire()) : fondre(0, taire); return; } // onglet caché : les minuteries y sont ralenties, on coupe net
  if (!el) {
    el = new Audio(); el.preload = "auto"; el.addEventListener("waiting", patienter); el.addEventListener("ended", boucler); el.addEventListener("timeupdate", () => { if (voulu && !el.paused && el.currentTime) dire("joue"); });
    el.addEventListener("error", () => { if (el.getAttribute("src")) secourir(el.ended || el.duration - el.currentTime < 3 ? 0 : el.currentTime); }); setInterval(veiller, 2000);
    addEventListener("online", () => { if (!voulu || !reprise) return; clearTimeout(reprise); reprise = essais = 0; recharger(places[source] || 0); }); // connexion revenue : sans attendre le prochain essai
  }
  if (source !== src) { taire(); clearInterval(minuterie); finirReserve(); clearTimeout(reprise); reprise = essais = bloque = 0; source = src; el.src = src; el.volume = 0; dire("charge"); caler(src); }
  if (el.paused && !reprise && !reserve) el.error ? recharger(places[src] || 0) : lancer(); // après une panne, l'élément garde son erreur : il faut redemander le fichier
  fondre(volume);
}
