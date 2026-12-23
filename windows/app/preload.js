const { contextBridge, ipcRenderer } = require("electron");
const ecoute = (canal, f) => { const g = (_e, v) => f(v); ipcRenderer.on(canal, g); return () => ipcRenderer.removeListener(canal, g); };
contextBridge.exposeInMainWorld("bureau", {
  plein: (v) => ipcRenderer.send("plein", !!v),
  cacher: () => ipcRenderer.send("cacher"),
  montrer: () => ipcRenderer.send("montrer"),
  etat: (e) => ipcRenderer.send("etat", e),
  etape: (e) => ipcRenderer.send("etape", e),
  enregistrer: (nom, texte) => ipcRenderer.invoke("enregistrer", nom, texte),
  article: (lien) => ipcRenderer.invoke("article", String(lien)),
  son: (nom) => ipcRenderer.invoke("son", nom),
  ouvrir: (nom) => ipcRenderer.send("ouvrir", nom),
  surPlein: (f) => ecoute("plein", f),
  surOrdre: (f) => ecoute("ordre", f),
});
