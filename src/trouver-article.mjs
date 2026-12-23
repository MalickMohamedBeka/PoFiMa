// Retrouve le PDF librement accessible d'un article à partir d'un lien ou d'un DOI.
// Sert au site (fonction Cloudflare) et au programme Windows. Ne contourne aucun accès payant.
const AGENT = "PoFiMa/1.5 (+https://pofima.pages.dev)", MAX = 60e6;
const erreur = (code) => Object.assign(new Error(code), { code });

export function adressePermise(u) {
  let x; try { x = new URL(u); } catch { return null; }
  if (!/^https?:$/.test(x.protocol) || x.username || x.password || (x.port && !["80", "443"].includes(x.port))) return null;
  const h = x.hostname.toLowerCase().replace(/\.$/, "");
  // Ni machine locale, ni réseau privé, ni adresse numérique
  if (!h.includes(".") || h.includes(":") || /^[\d.]+$/.test(h) || /(^|\.)(localhost|local|internal|lan|home|corp|test|invalid|arpa|onion)$/.test(h) || /(^|\.)(nip|sslip|xip)\.io$|localtest\.me$/.test(h)) return null;
  return x.href;
}
async function lire(rep, max) {
  const annonce = +rep.headers.get("content-length") || 0;
  if (annonce > max) { fermer(rep); throw erreur("lourd"); }
  // Un seul tampon : garder les morceaux puis les recoller doublerait la mémoire d'un gros PDF
  let o = new Uint8Array(annonce || 1 << 20), n = 0; const r = rep.body.getReader();
  for (;;) {
    const { done, value } = await r.read(); if (done) break;
    if (n + value.length > max) { r.cancel().catch(() => {}); throw erreur("lourd"); }
    if (n + value.length > o.length) { const g = new Uint8Array(Math.min(max, Math.max(o.length * 2, n + value.length))); g.set(o); o = g; }
    o.set(value, n); n += value.length;
  }
  return n === o.length ? o : o.slice(0, n);
}
// Une réponse laissée ouverte occupe une connexion : Cloudflare n'en permet que six à la fois
const fermer = (rep) => { rep.body?.cancel().catch(() => {}); };
async function visiter(url, chercher, limite) {
  for (let saut = 0; saut < 7; saut++) {
    const u = adressePermise(url); if (!u) throw erreur("adresse");
    const c = new AbortController(), minuterie = setTimeout(() => c.abort(), 15000); let rep;
    try { rep = await chercher(u, { redirect: "manual", headers: { "user-agent": AGENT, accept: "application/pdf,text/html;q=0.8,*/*;q=0.5" }, signal: AbortSignal.any([c.signal, limite]) }); }
    finally { clearTimeout(minuterie); }
    const l = rep.headers.get("location");
    if (rep.status >= 300 && rep.status < 400 && l) { fermer(rep); url = new URL(l, u).href; continue; }
    return { rep, url: u };
  }
  throw erreur("absent");
}
const NOMS = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", sol: "/", colon: ":", period: ".", equals: "=", quest: "?" };
const entites = (t) => t.replace(/&(?:#(\d{1,6})|#x([\da-f]{1,5})|([a-z]+));/gi, (e, d, h, n) => (n ? NOMS[n.toLowerCase()] ?? e : String.fromCodePoint(d ? +d : parseInt(h, 16)))).trim();
function pdfDansPage(html, url) {
  const attr = (b, n) => (b.match(new RegExp(`\\b${n}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i")) || []).slice(2).find(Boolean);
  const l = [];
  for (const b of html.match(/<meta\b[^>]*>/gi) || []) if (/citation_pdf_url|eprints\.document_url|bepress_citation_pdf_url/i.test(attr(b, "name") || attr(b, "property") || "")) l.push(attr(b, "content"));
  for (const b of html.match(/<link\b[^>]*>/gi) || []) if (/application\/pdf/i.test(attr(b, "type") || "")) l.push(attr(b, "href"));
  // Les liens ordinaires en dernier recours : sur une page d'éditeur, ils mènent aussi à des notices ou à des conditions de vente
  if (!l.some(Boolean)) for (const b of html.match(/<a\b[^>]*>/gi) || []) { const h = attr(b, "href"); if (h && /\.pdf([?#]|$)/i.test(h)) l.push(h); if (l.length > 4) break; }
  return [...new Set(l.filter(Boolean).map((x) => { try { return new URL(entites(x), url).href; } catch { return null; } }).filter(Boolean))].slice(0, 4);
}
// Le DOI d'une adresse ou d'une phrase, sans la ponctuation qui le suit ; les parenthèses et les anciens <...> peuvent en faire partie
export function lireDoi(t) {
  let x = t.replace(/^(https?:\/\/(?:dx\.)?doi\.org\/[^?#]*)[?#].*$/i, "$1"); try { x = decodeURIComponent(x); } catch {}
  const [, seul] = x.match(/^(?:doi:\s*|https?:\/\/(?:dx\.)?doi\.org\/)?(10\.\d{4,9}\/\S+)$/i) || [];
  let d = seul || (x.match(/10\.\d{4,9}\/[^\s"<>?#&]+/) || [""])[0];
  for (let avant; avant !== d;) {
    avant = d; d = d.replace(/[.,;:'"»”]+$/, "").replace(/\/(pdf|full|abstract|epdf|html|fulltext)$/i, "").replace(/\.pdf$/i, "");
    for (const [o, f] of ["()", "[]"]) if (d.endsWith(f) && d.split(f).length > d.split(o).length) d = d.slice(0, -1);
  }
  return /^10\.1101\//.test(d) ? d.replace(/v\d+(\.full(-text)?)?$/i, "") : d; // bioRxiv et medRxiv ajoutent la version
}
const nommer = (url) => {
  let n = new URL(url).pathname.split("/").pop() || "article"; try { n = decodeURIComponent(n); } catch {}
  return [...n.replace(/\.pdf$/i, "")].slice(0, 150).join("") + ".pdf";
};
export async function trouverArticle(entree, chercher = fetch) {
  const t = String(entree || "").trim().slice(0, 2000), file = [], vus = new Set(); let payant = false, lourd = false;
  const ar = t.match(/arxiv(?:\.org\/(?:abs|pdf|html)\/|[:.]\s*)([a-z-]+(?:\.[a-z]{2})?\/\d{7}|\d{4}\.\d{4,5})(v\d+)?/i), doi = lireDoi(t), limite = AbortSignal.timeout(90000);
  if (ar) file.push(`https://arxiv.org/pdf/${ar[1]}${ar[2] || ""}`);
  if (/^https?:\/\//i.test(t)) file.push(t); else if (!ar && !doi && /^[\w-]+(\.[\w-]+)+\//.test(t)) file.push(`https://${t}`);
  if (doi && !ar) {
    // OpenAlex connaît les versions en accès libre
    try {
      const r = await chercher(`https://api.openalex.org/works/doi:${encodeURIComponent(doi)}?select=best_oa_location,locations`, { headers: { "user-agent": AGENT }, signal: AbortSignal.timeout(9000) });
      if (r.ok) { const w = await r.json(); for (const l of [w.best_oa_location, ...(w.locations || []).filter((x) => x.is_oa)]) if (l) file.push(l.pdf_url, l.landing_page_url); }
    } catch {}
    file.push(`https://doi.org/${encodeURI(doi).replace(/[?#]/g, encodeURIComponent)}`);
  }
  if (!file.length) throw erreur("lien");
  for (let n = 0; file.length && n < 9 && !limite.aborted; n++) {
    const u = file.shift(); if (!u || vus.has(u)) { n--; continue; } vus.add(u);
    try {
      const { rep, url } = await visiter(u, chercher, limite);
      if (!rep.ok) { fermer(rep); if ([401, 402, 403].includes(rep.status)) payant = true; continue; }
      const genre = rep.headers.get("content-type") || "", html = /html/i.test(genre), o = await lire(rep, html ? 4e6 : MAX), tete = new TextDecoder("latin1").decode(o.subarray(0, 1024));
      if (tete.includes("%PDF-")) return { octets: o, url, nom: nommer(url) };
      if (html || /<html/i.test(tete)) file.unshift(...pdfDansPage(new TextDecoder().decode(o), url));
    } catch (e) { if (e.code === "lourd") lourd = true; if (e.code === "adresse" && !file.length && vus.size === 1) throw e; }
  }
  throw erreur(lourd ? "lourd" : payant ? "payant" : "absent");
}
