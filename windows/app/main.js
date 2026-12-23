// PoFiMa : fenêtre, icône près de l'horloge, mini-fenêtre, fiches PDF
const { app, BrowserWindow, Tray, Menu, ipcMain, shell, screen, globalShortcut, powerSaveBlocker, Notification, nativeImage, powerMonitor } = require("electron");
const path = require("path"), fs = require("fs"), dns = require("dns").promises, net = require("net");

app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
app.setAppUserModelId("ma.uib.pofima");
// Avant de s'appeler PoFiMa, l'outil s'appelait « Pomodoro de lecture » : on garde ses réglages
const ancien = path.join(app.getPath("appData"), "Pomodoro de lecture");
if (!app.commandLine.hasSwitch("user-data-dir") && fs.existsSync(ancien)) app.setPath("userData", ancien);
const premier = app.requestSingleInstanceLock();
if (!premier) app.quit();

let win, mini, icone, quitter = false, prevenu = false, avant = null, veille = null;
let etat = { actif: false, fini: false, nom: "Survoler", reste: "", pause: false };
const image = path.join(__dirname, process.platform === "win32" ? "icon.ico" : "tray.png");
const vivante = (w) => w && !w.isDestroyed();
const dossier = () => {
  const doc = app.getPath("documents"), d = path.join(doc, "PoFiMa"), avantNom = path.join(doc, "Pomodoro de lecture");
  if (!fs.existsSync(d) && fs.existsSync(avantNom)) { try { fs.renameSync(avantNom, d); } catch {} }
  fs.mkdirSync(d, { recursive: true }); return d;
};
const montrer = () => { if (win.isMinimized()) win.restore(); win.show(); win.focus(); };
const ordre = (o) => win.webContents.send("ordre", o);

function creer() {
  win = new BrowserWindow({
    width: 1280, height: 760, minWidth: 380, minHeight: 420, show: false, backgroundColor: "#1E2B3D", autoHideMenuBar: true, icon: image,
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, spellcheck: false },
  });
  win.removeMenu();
  win.loadFile(path.join(__dirname, "index.html"));
  if (!process.argv.includes("--discret")) win.once("ready-to-show", () => win.show());
  win.on("enter-full-screen", () => win.webContents.send("plein", true));
  win.on("leave-full-screen", () => { win.setAlwaysOnTop(false); win.webContents.send("plein", false); });
  // La croix range la fenêtre près de l'horloge, le minuteur continue
  win.on("close", (e) => {
    if (quitter) return;
    e.preventDefault();
    if (win.isFullScreen()) win.setFullScreen(false);
    win.hide();
    if (!prevenu && Notification.isSupported()) { prevenu = true; new Notification({ title: "PoFiMa", body: "Il continue près de l'horloge. Clic droit sur l'icône pour quitter.", silent: true }).show(); }
  });
  // Aucune page externe : seule la mini-fenêtre peut s'ouvrir
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.webContents.session.setPermissionRequestHandler((_w, p, ok) => ok(["fullscreen", "screen-wake-lock", "clipboard-sanitized-write"].includes(p)));
  win.webContents.setWindowOpenHandler(({ url, frameName }) => {
    if (/^(https?:|mailto:)/i.test(url)) { shell.openExternal(url); return { action: "deny" }; } // le navigateur ou la messagerie de l'utilisateur
    if (url !== "about:blank" || frameName !== "mini") return { action: "deny" };
    const { workArea: z } = screen.getDisplayMatching(win.getBounds());
    return { action: "allow", overrideBrowserWindowOptions: {
      width: 380, height: 130, minWidth: 300, minHeight: 110, x: z.x + z.width - 400, y: z.y + z.height - 150, frame: false, alwaysOnTop: true,
      skipTaskbar: true, maximizable: false, fullscreenable: false, minimizable: false, backgroundColor: "#1E2B3D", icon: image,
    } };
  });
  win.webContents.on("did-create-window", (w) => { mini = w; w.setAlwaysOnTop(true, "screen-saver"); w.on("closed", () => { mini = null; }); });
}

function menu() {
  const w = process.platform === "win32", auto = w && app.getLoginItemSettings({ args: ["--discret"] }).openAtLogin;
  icone.setContextMenu(Menu.buildFromTemplate([
    { label: "Ouvrir", click: montrer },
    { label: etat.actif ? "Suspendre (Ctrl+Alt+P)" : "Démarrer (Ctrl+Alt+P)", enabled: !etat.fini, click: () => ordre("jouer") },
    { label: "Mini-fenêtre", click: () => { if (vivante(mini)) mini.show(); else ordre("mini"); } },
    { type: "separator" },
    { label: "Ouvrir mes fiches", click: () => shell.openPath(dossier()) },
    { label: "Créer un raccourci sur le Bureau", visible: w, click: () => shell.writeShortcutLink(path.join(app.getPath("desktop"), "PoFiMa.lnk"), { target: process.execPath, icon: process.execPath, iconIndex: 0, description: "PoFiMa" }) },
    { label: "Lancer au démarrage de Windows", type: "checkbox", checked: auto, visible: w, click: (m) => app.setLoginItemSettings({ openAtLogin: m.checked, args: ["--discret"] }) },
    { type: "separator" },
    { label: "Quitter", click: () => { quitter = true; app.quit(); } },
  ]));
}

// Fin de pause (ou pause passée) : tout revient comme avant
function retablir() {
  if (!avant) return;
  const a = avant; avant = null;
  win.setAlwaysOnTop(false);
  if (!a.plein) win.setFullScreen(false);
  if (a.reduite) win.minimize(); else if (!a.visible) win.hide();
  if (vivante(mini)) mini.show();
}

const deNous = (e) => vivante(win) && e.sender === win.webContents;
ipcMain.on("plein", (e, v) => { if (!deNous(e)) return; if (v) montrer(); win.setFullScreen(v); });
ipcMain.on("cacher", (e) => { if (!deNous(e)) return; if (win.isFullScreen()) win.setFullScreen(false); win.hide(); });
ipcMain.on("montrer", (e) => { if (deNous(e)) montrer(); });
ipcMain.on("etat", (e, n) => {
  if (!deNous(e)) return;
  const change = n.actif !== etat.actif || n.fini !== etat.fini;
  etat = n;
  icone.setToolTip(`${n.nom} ${n.reste}${n.titre ? "\n" + String(n.titre).slice(0, 60) : ""}`.trim());
  if (change) menu();
  if (!n.pause) retablir();
  if (n.actif && veille === null) veille = powerSaveBlocker.start("prevent-display-sleep");
  if (!n.actif && veille !== null) { powerSaveBlocker.stop(veille); veille = null; }
});
ipcMain.on("etape", (e, n) => {
  if (!deNous(e)) return;
  if (n.pause && n.plein) {
    avant = { visible: win.isVisible(), reduite: win.isMinimized(), plein: win.isFullScreen() };
    if (vivante(mini)) mini.hide();
    montrer(); win.setAlwaysOnTop(true, "screen-saver"); win.setFullScreen(true); win.moveTop();
  } else if (n.fini) montrer();
});
const nomPdf = (nom) => {
  const propre = path.basename(String(nom)).replace(/[\u0000-\u001f<>:"/\\|?*]/g, "").slice(0, 160);
  if (!/^[^.\s].*\.pdf$/.test(propre)) throw new Error("nom invalide");
  return propre;
};
ipcMain.handle("enregistrer", (e, nom, octets) => {
  if (!deNous(e)) throw new Error("refusé");
  const propre = nomPdf(nom), b = Buffer.from(octets);
  if (b.length > 2e8 || b.subarray(0, 5).toString() !== "%PDF-") throw new Error("PDF invalide");
  fs.writeFileSync(path.join(dossier(), propre), b);
  return `Documents > PoFiMa > ${propre}`;
});
// Ici, contrairement au site, le réseau local est à portée : un nom public qui mène chez l'utilisateur est refusé
const prive = new net.BlockList();
for (const [a, n] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.168.0.0", 16], ["224.0.0.0", 3]]) prive.addSubnet(a, n, "ipv4");
for (const [a, n] of [["::", 127], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]]) prive.addSubnet(a, n, "ipv6");
const chercher = async (u, o) => {
  const l = await dns.lookup(new URL(u).hostname, { all: true });
  if (l.some((x) => prive.check(x.address, `ipv${x.family}`))) throw Object.assign(new Error("adresse"), { code: "adresse" });
  return fetch(u, o);
};
ipcMain.handle("article", async (e, lien) => { if (!deNous(e)) throw new Error("refusé"); try { const { trouverArticle } = await import("./trouver-article.mjs"); const a = await trouverArticle(lien, chercher); return { octets: a.octets, nom: a.nom }; } catch (x) { return { code: x.code || "absent" }; } });
ipcMain.handle("son", (e, nom) => { if (!deNous(e) || !/^[a-z]+$/.test(nom)) throw new Error("refusé"); return fs.readFileSync(path.join(__dirname, "sons", `${nom}.mp3`)); });
ipcMain.on("ouvrir", (e, nom) => { if (deNous(e)) shell.openPath(path.join(dossier(), nomPdf(nom))); });

if (premier) {
  app.on("second-instance", () => vivante(win) && montrer());
  app.on("window-all-closed", () => {});
  app.on("before-quit", () => { quitter = true; });
  app.whenReady().then(() => {
    icone = new Tray(process.platform === "win32" ? image : nativeImage.createFromPath(image));
    icone.on("click", () => montrer());
    creer(); menu();
    powerMonitor.on("suspend", () => ordre("veille")); // le PC s'endort : on suspend le temps
    globalShortcut.register("Control+Alt+P", () => ordre("jouer"));
  });
}
