// Recherche sans se soucier des accents, des majuscules, des ligatures ni des traits d'union, ni de la forme des apostrophes
const PAREILS = { "’": "'", "‘": "'", "ʼ": "'", "′": "'", "`": "'", "´": "'", "“": '"', "”": '"', "„": '"', "«": '"', "»": '"', œ: "oe", Œ: "oe", æ: "ae", Æ: "ae", ß: "ss", ø: "o", Ø: "o", ł: "l", Ł: "l" };
const plat = (c) => c.replace(/[’‘ʼ′`´“”„«»œŒæÆßøØłŁ]/g, (x) => PAREILS[x]).normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
export const simple = (t) => plat(String(t || "")).replace(/[-\u00ad\u2010-\u2015]/g, "").replace(/\s+/g, " ").trim();
export { plat };
