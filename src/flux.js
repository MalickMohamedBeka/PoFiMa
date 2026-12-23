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
