// Ambiances de concentration : de vrais enregistrements, chargés à la demande,
// fondus sur eux-mêmes pour ne jamais entendre la coupure.
const T = { train: "M6 4h12v12H6zM6 10h12M9 13h.01M15 13h.01M8 16l-3 5M16 16l3 5M7 19h10", bateau: "M3 15h18l-3 5H6zM12 3v12M12 4l6 8h-6M10 7l-4 5h4", coran: "M12 7c-2-2-5-2.500-9-2v13c4-.5 7 0 9 2 2-2 5-2.500 9-2V5c-4-.5-7 0-9 2zM12 7v13", perso: "M9 18V6l10-2v11M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19 15a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z", pluie: "M7 15a4.5 4.5 0 0 1 .4-9A6 6 0 0 1 19 8.5a3.5 3.5 0 0 1-1 6.5M8 18l-1 3M12.5 17l-1.2 4M17 18l-1 3", orage: "M7 14a4.5 4.5 0 0 1 .4-9A6 6 0 0 1 19 7.5a3.5 3.5 0 0 1-1 6.5M13 11l-3 5h4l-3 5", ruisseau: "M3 7c3-3 6 3 9 0s6 3 9 0M3 12.5c3-3 6 3 9 0s6 3 9 0M3 18c3-3 6 3 9 0s6 3 9 0", vagues: "M2 18c4 0 4-3 7-3s3 3 6 3 3-3 7-3M4 12C5 6 10 4 14 6c-3 0-4 3-2 5", foret: "M12 21v-5M12 3l5 7h-3l4 6H6l4-6H7z", feu: "M12 3c1 4 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.6 1 2.2 1.6 2.4C10.400 9 10.500 6 12 3z", nuit: "M20 14A8.500 8.500 0 0 1 10 4a8.500 8.500 0 1 0 10 10zM17 4v4M15 6h4", cafe: "M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 11h2a2.500 2.500 0 0 1 0 5h-2M8 3v3M12 3v3", vent: "M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h6a2 2 0 1 1-2 2", piano: "M3 5h18v14H3zM9 5v8M15 5v8M7.500 13h3M13.500 13h3M9 13v6M15 13v6", brun: "M3 12h2l2-6 3 13 3-15 3 12 2-4h3", horloge: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" };
export const SONS = {
  horloge: { nom: "Tic-tac" }, coran: { nom: "Coran", flux: true }, piano: { nom: "Piano calme", gain: 1.5 }, pluie: { nom: "Pluie" }, orage: { nom: "Orage", gain: 0.85 }, ruisseau: { nom: "Ruisseau" }, vagues: { nom: "Vagues", gain: 1.4 },
  foret: { nom: "Forêt", gain: 1.8 }, feu: { nom: "Feu de bois", gain: 0.85 }, nuit: { nom: "Nuit d'été", gain: 0.9 }, vent: { nom: "Vent", gain: 0.8 }, cafe: { nom: "Café", gain: 0.85 }, train: { nom: "Train", boucle: 7.23975 }, bateau: { nom: "Bateau" }, brun: { nom: "Bruit brun", gain: 0.5 }, perso: { nom: "Mon son", flux: true },
};
for (const k in SONS) SONS[k].trait = T[k];
export const CREDITS = "Pluie : alex36917. Orage : digifishmusic. Vagues : Luftrum. Piano : Alexander Holm (Salamander). Sons raccourcis et adaptés, CC BY. Ruisseau : gluckose. Forêt : kvgarlic. Vent : felix.blume. Tic-tac : cmorris035. CC0. Feu : ezwa. Nuit : Lisa Redfern. Café : stephan. Domaine public. Coran : récitations de Mishary Alafasy et Abdul Basit Abdus Samad, diffusées par Islamic Network (alquran.cloud).";

const tampons = {}, voix = {};
let ctx, bus, voulus = [], erreur = () => {};

async function charger(nom) {
  if (nom === "brun") {
    const b = ctx.createBuffer(2, ctx.sampleRate * 20, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let v = 0; for (let i = 0; i < d.length; i++) { v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = v * 2.2; } }
    return b;
  }
  let octets;
  if (window.bureau?.son) octets = await window.bureau.son(nom);
  else { const x = await fetch(`sons/${nom}.mp3`); if (!x.ok) throw new Error(nom); octets = await x.arrayBuffer(); }
  return ctx.decodeAudioData(octets instanceof ArrayBuffer ? octets : octets.buffer.slice(octets.byteOffset, octets.byteOffset + octets.byteLength));
}
const tampon = (nom) => (tampons[nom] ||= charger(nom).catch((e) => { delete tampons[nom]; throw e; }));

/* ---------- Ambiance continue : deux lectures qui se croisent ---------- */
const FONDU = 3, montee = new Float32Array(33).map((_, i) => Math.sin((i / 32) * Math.PI / 2)), descente = montee.slice().reverse();
function nappe(b, sortie) {
  let suite = 0, sources = [];
  const poser = () => {
    const D = b.duration, l = D > 40 ? D * (0.6 + Math.random() * 0.25) : D - 0.15, o = Math.random() * Math.max(0, D - l - 0.05), t = Math.max(suite, ctx.currentTime + 0.05), s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = b; g.gain.setValueAtTime(0, t); g.gain.setValueCurveAtTime(montee, t, FONDU); g.gain.setValueCurveAtTime(descente, t + l - FONDU, FONDU);
    s.connect(g).connect(sortie); s.start(t, o, l); sources.push(s); s.onended = () => { sources = sources.filter((x) => x !== s); g.disconnect(); }; suite = t + l - FONDU;
  };
  return { tic: () => { if (suite < ctx.currentTime + 4) poser(); }, stop: () => sources.forEach((s) => { try { s.stop(); } catch {} }) };
}

// Un son rythmé (le train) tourne exactement sur sa période : un fondu décalerait les roues
function rythme(b, sortie, periode) {
  const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = periode; s.loopEnd = periode * 2; s.connect(sortie); s.start(0, periode);
  return { tic: () => {}, stop: () => { try { s.stop(); } catch {} } };
}

/* ---------- Piano calme : composé au fil de l'eau, jamais deux fois pareil ---------- */
const TOUCHES = [45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81], CASE = 7.5; // notes enregistrées (MIDI)
const ACCORDS = [[50, 57, 66], [47, 54, 62], [55, 59, 66], [52, 59, 67], [45, 57, 64], [50, 54, 61]]; // ré majeur, doux et ouvert
const GAMME = [62, 64, 66, 69, 71, 74, 76, 78, 81], VERS = [[1, 2, 4], [2, 3, 5], [0, 3, 4], [4, 2, 0], [0, 1, 5], [2, 1, 4]];
function piano(b, sortie) {
  const reverb = ctx.createConvolver(), n = ctx.sampleRate * 4, imp = ctx.createBuffer(2, n, ctx.sampleRate), sec = ctx.createGain(), mouille = ctx.createGain();
  for (let c = 0; c < 2; c++) { const d = imp.getChannelData(c); let lisse = 0; for (let i = 0; i < n; i++) { const t = i / n; lisse += (Math.random() * 2 - 1 - lisse) * (0.5 - 0.4 * t); d[i] = lisse * (1 - t) ** 3; } }
  reverb.buffer = imp; sec.gain.value = 0.8; mouille.gain.value = 0.55; sec.connect(sortie); mouille.connect(reverb).connect(sortie);
  let suite = 0, accord = 0, degre = 3, sources = [];
  const note = (m, t, v) => {
    const i = TOUCHES.reduce((p, x, k) => (Math.abs(x - m) < Math.abs(TOUCHES[p] - m) ? k : p), 0), s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = b; s.playbackRate.value = 2 ** ((m - TOUCHES[i]) / 12); g.gain.value = v * (0.9 + Math.random() * 0.2);
    s.connect(g); g.connect(sec); g.connect(mouille); s.start(t, i * CASE + 0.06, 7.2); sources.push(s); s.onended = () => { sources = sources.filter((x) => x !== s); g.disconnect(); };
  };
  const mesure = (t) => {
    const h = () => Math.random() * 0.05, L = 7.2, pas = L / 8;
    ACCORDS[accord].forEach((m, k) => { if (k < 2 || Math.random() < 0.7) note(m, t + k * (0.35 + Math.random() * 0.5) + h(), k ? 0.34 : 0.42); });
    const combien = [1, 2, 2, 3, 3, 4][Math.floor(Math.random() * 6)], temps = [2, 3, 4, 5, 6, 7].sort(() => Math.random() - 0.5).slice(0, combien).sort();
    for (const k of temps) { degre = Math.max(0, Math.min(GAMME.length - 1, degre + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)])); note(GAMME[degre], t + k * pas + h(), 0.24 + Math.random() * 0.14); }
    accord = VERS[accord][Math.floor(Math.random() * 3)]; return t + L + (Math.random() < 0.18 ? L / 2 : 0);
  };
  return { tic: () => { if (suite < ctx.currentTime + 3) suite = mesure(Math.max(suite, ctx.currentTime + 0.15)); }, stop: () => { sources.forEach((s) => { try { s.stop(); } catch {} }); sec.disconnect(); mouille.disconnect(); reverb.disconnect(); } };
}

/* ---------- Commandes ---------- */
export function jouerSons(contexte, sortie, liste, surErreur) {
  ctx = contexte; erreur = surErreur; if (!ctx) return;
  if (!bus) { bus = ctx.createDynamicsCompressor(); bus.threshold.value = -12; bus.knee.value = 8; bus.ratio.value = 12; bus.attack.value = 0.004; bus.release.value = 0.2; bus.connect(sortie); } // évite toute saturation
  voulus = liste.filter((x) => SONS[x] && !SONS[x].flux && x !== "horloge");
  const dose = 1 / Math.sqrt(Math.max(1, voulus.length)), la = ctx.currentTime;
  for (const [k, v] of Object.entries(voix)) if (!voulus.includes(k)) {
    delete voix[k]; v.g.gain.cancelScheduledValues(la); v.g.gain.setTargetAtTime(0, la, 0.28); setTimeout(() => { v.jeu?.stop(); v.g.disconnect(); if (!voix[k]) delete tampons[k]; }, 1600);
  }
  for (const k of voulus) {
    const niveau = (SONS[k].gain || 1) * dose * 2.2;
    if (voix[k]) { voix[k].g.gain.setTargetAtTime(niveau, la, 0.4); continue; }
    const g = ctx.createGain(), v = (voix[k] = { g }); g.gain.value = 0; g.connect(bus);
    tampon(k).then((b) => { if (voix[k] !== v) return; v.jeu = SONS[k].boucle ? rythme(b, g, SONS[k].boucle) : (k === "piano" ? piano : nappe)(b, g); v.jeu.tic(); g.gain.setTargetAtTime(niveau, ctx.currentTime, 0.7); })
      .catch(() => { if (voix[k] === v) { delete voix[k]; g.disconnect(); if (voulus.includes(k)) erreur(k); } });
  }
}
export const ticSons = () => { if (ctx?.state === "running") for (const k in voix) voix[k].jeu?.tic(); };
